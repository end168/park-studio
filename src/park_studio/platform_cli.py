"""Park Studio 统一官方平台 CLI 适配器层（CLI 优先 → Chrome CDP 自动回退）。

架构原则：
1. 凡是开放了官方 CLI 的平台（首批：抖音 `douyin-open-cli`），只需实现 `PlatformCLIAdapter` 并注册进 `ADAPTERS`，
   即可在全链路（登录体检 / 粉丝采数 / 作品拉取 / 发布前方案预检 / 明确授权后的官方投稿）自动优先走官方通道。
2. 若本机未安装该平台官方 CLI、或尚未完成扫码授权、或 `platformTransportMode == "cdp_only"`，
   系统自动平滑回退到 Park Studio 原生 Chrome CDP，零配置中断。
3. 严守人机安全红线：
   - `prepare_publish_plan` 仅做文件/授权校验与本地 `--dry-run` 预演，绝不上传或发布；
   - `commit_publish` 必须显式传入 `confirmed=True`（由人类看过最终文件/标题/封面/可见范围后拍板）才会加 `--yes` 执行。
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import tempfile
import threading
import time
from pathlib import Path
from typing import Any

_STATUS_LOCK = threading.Lock()
_STATUS_CACHE: dict[str, tuple[float, dict[str, Any]]] = {}
_VERSION_CACHE: dict[str, str] = {}
_STATUS_TTL_S = 60.0


def invalidate_status_cache(platform: str | None = None) -> None:
    with _STATUS_LOCK:
        if platform is None:
            _STATUS_CACHE.clear()
        else:
            _STATUS_CACHE.pop(platform, None)


def _find_cli_binary(cli_name: str) -> str:
    found = shutil.which(cli_name)
    if found:
        return found
    for cand in (
        Path.home() / ".local" / "bin" / cli_name,
        Path("/opt/homebrew/bin") / cli_name,
        Path("/usr/local/bin") / cli_name,
    ):
        if cand.is_file() and os.access(cand, os.X_OK):
            return str(cand)
    return ""


def _parse_json_output(raw: str) -> dict[str, Any]:
    txt = (raw or "").strip()
    if not txt:
        return {}
    try:
        obj = json.loads(txt)
        return obj if isinstance(obj, dict) else {"data": obj}
    except json.JSONDecodeError:
        # 兼容前置警告行 + 尾随 JSON
        idx = txt.find("{")
        if idx >= 0:
            try:
                obj = json.loads(txt[idx:])
                if isinstance(obj, dict):
                    return obj
            except json.JSONDecodeError:
                pass
    return {"raw": txt}


class PlatformCLIAdapter:
    """所有官方平台 CLI 适配器的统一协议基类。未来小红书/B站/YouTube 等开放官方 CLI 时直接继承并注册。"""

    platform: str = ""
    cli_name: str = ""
    display_name: str = ""
    install_doc_url: str = ""

    def find_binary(self) -> str:
        return _find_cli_binary(self.cli_name)

    def run_cmd(self, args: list[str], *, timeout_s: float = 30.0) -> tuple[int, dict[str, Any], str]:
        binary = self.find_binary()
        if not binary:
            raise FileNotFoundError(f"未安装官方 CLI：{self.cli_name}")
        env = dict(os.environ)
        env.setdefault("METRICS_LOG_LEVEL", "none")
        proc = subprocess.run(
            [binary, *args],
            capture_output=True,
            text=True,
            timeout=timeout_s,
            env=env,
        )
        parsed = _parse_json_output(proc.stdout)
        err = (proc.stderr or "").strip()
        return proc.returncode, parsed, err

    def status(self) -> dict[str, Any]:
        raise NotImplementedError

    def login_begin(self) -> dict[str, Any]:
        raise NotImplementedError

    def login_complete(self) -> dict[str, Any]:
        raise NotImplementedError

    def prepare_publish_plan(
        self,
        *,
        title: str,
        desc: str,
        tags: list[str],
        video_path: str,
        cover_path: str = "",
        private_status: int = 0,
    ) -> dict[str, Any]:
        raise NotImplementedError

    def commit_publish(
        self,
        *,
        title: str,
        desc: str,
        tags: list[str],
        video_path: str,
        cover_path: str = "",
        private_status: int = 0,
        confirmed: bool = False,
        existing_video_id: str = "",
        existing_image_id: str = "",
    ) -> dict[str, Any]:
        raise NotImplementedError

    def collect_followers(self) -> dict[str, Any] | None:
        return None

    def collect_works(self, *, count: int = 20) -> list[dict[str, Any]] | None:
        return None


class DouyinOpenCLIAdapter(PlatformCLIAdapter):
    """抖音开放平台官方 CLI（`douyin-open-cli`）适配器。"""

    platform = "douyin"
    cli_name = "douyin-open-cli"
    display_name = "抖音官方 CLI"
    install_doc_url = "https://lf-aihub.douyinpic.com/obj/developer/douyin-open-cli/douyin-open-cli-installation-guide.md"

    def _version(self, binary: str) -> str:
        with _STATUS_LOCK:
            if binary in _VERSION_CACHE:
                return _VERSION_CACHE[binary]
        try:
            proc = subprocess.run([binary, "--version"], capture_output=True, text=True, timeout=3.0)
            v = (proc.stdout or proc.stderr or "").strip().splitlines()[0] if (proc.stdout or proc.stderr) else ""
        except Exception:
            v = ""
        if v:
            with _STATUS_LOCK:
                _VERSION_CACHE[binary] = v
        return v

    def status(self, *, use_cache: bool = True) -> dict[str, Any]:
        binary = self.find_binary()
        if not binary:
            return {
                "platform": self.platform,
                "cliName": self.cli_name,
                "displayName": self.display_name,
                "installed": False,
                "binary": "",
                "version": "",
                "loggedIn": False,
                "ready": False,
                "openId": "",
                "reason": "cli_not_installed",
                "hint": f"未安装 {self.cli_name}，自动使用 Chrome CDP 回退方案",
                "installDocUrl": self.install_doc_url,
            }
        now_m = time.monotonic()
        if use_cache:
            with _STATUS_LOCK:
                hit = _STATUS_CACHE.get(self.platform)
                if hit and (now_m - hit[0]) < _STATUS_TTL_S:
                    return dict(hit[1])
        ver = self._version(binary)
        try:
            code, payload, err = self.run_cmd(["auth", "status"], timeout_s=5.0)
        except Exception as exc:
            res = {
                "platform": self.platform,
                "cliName": self.cli_name,
                "displayName": self.display_name,
                "installed": True,
                "binary": binary,
                "version": ver,
                "loggedIn": False,
                "ready": False,
                "openId": "",
                "reason": f"status_error: {exc}",
                "hint": "检查抖音官方 CLI 登录态失败，自动回退 Chrome CDP",
                "installDocUrl": self.install_doc_url,
            }
            with _STATUS_LOCK:
                _STATUS_CACHE[self.platform] = (time.monotonic(), res)
            return dict(res)

        data = payload.get("data") if isinstance(payload.get("data"), dict) else {}
        logged_in = bool(data.get("logged_in"))
        cred_status = str(data.get("credential_status") or ("valid" if logged_in else "unknown"))
        open_id = str(data.get("open_id") or "")
        missing_scopes = data.get("missing_scopes") if isinstance(data.get("missing_scopes"), list) else []
        # 只要本地已登录且未缺失核心投稿/读数 scope，即可优先走官方 CLI（access token 过期会由 CLI 自动续期）
        core_needed = {"video.create", "user.video.list.info"}
        missing_core = [s for s in missing_scopes if s in core_needed]
        ready = bool(logged_in and not missing_core)

        if ready:
            hint = "抖音官方 CLI 已授权就绪（发布与采数优先走官方通道，自动续期）"
        elif logged_in and missing_core:
            hint = f"抖音官方 CLI 缺少必要权限（{', '.join(missing_core)}），请重新扫码或使用 Chrome CDP 回退"
        else:
            reason_code = str(data.get("reauthorization_reason") or cred_status or err or "not_logged_in")
            hint = f"已安装 {self.cli_name}（{ver or 'ready'}），尚未扫码授权（{reason_code}），当前自动回退 Chrome CDP"

        res = {
            "platform": self.platform,
            "cliName": self.cli_name,
            "displayName": self.display_name,
            "installed": True,
            "binary": binary,
            "version": ver,
            "loggedIn": logged_in,
            "ready": ready,
            "openId": open_id,
            "credentialStatus": cred_status,
            "missingScopes": missing_scopes,
            "exitCode": code,
            "reason": "" if ready else str(data.get("reauthorization_reason") or cred_status or "not_logged_in"),
            "hint": hint,
            "installDocUrl": self.install_doc_url,
        }
        with _STATUS_LOCK:
            _STATUS_CACHE[self.platform] = (time.monotonic(), res)
        return dict(res)

    def login_begin(self) -> dict[str, Any]:
        code, payload, err = self.run_cmd(["auth", "login", "--begin"], timeout_s=25.0)
        data = payload.get("data") if isinstance(payload.get("data"), dict) else {}
        qr_path = str(data.get("qr_image_path") or "")
        ver_url = str(data.get("verification_url") or "")
        already = bool(data.get("logged_in") and not qr_path)
        return {
            "ok": code == 0 or bool(qr_path) or already,
            "platform": self.platform,
            "alreadyLoggedIn": already,
            "qrImagePath": qr_path,
            "verificationUrl": ver_url,
            "expiresAt": str(data.get("expires_at") or ""),
            "retryAfterSeconds": int(data.get("retry_after_seconds") or 3),
            "error": err if (code != 0 and not qr_path and not already) else "",
        }

    def login_complete(self) -> dict[str, Any]:
        code, payload, err = self.run_cmd(["auth", "login", "--complete"], timeout_s=20.0)
        data = payload.get("data") if isinstance(payload.get("data"), dict) else {}
        st_str = str(data.get("status") or "").lower()
        logged_in = bool(data.get("logged_in") or st_str in ("authorized", "success", "completed"))
        pending = bool(not logged_in and st_str == "pending")
        if logged_in:
            invalidate_status_cache(self.platform)
        return {
            "ok": logged_in or pending,
            "platform": self.platform,
            "loggedIn": logged_in,
            "pending": pending,
            "openId": str(data.get("open_id") or ""),
            "retryAfterSeconds": int(data.get("retry_after_seconds") or 3),
            "error": err if (not logged_in and not pending) else "",
        }

    @staticmethod
    def _compose_douyin_text(title: str, desc: str, tags: list[str]) -> str:
        clean_title = (title or "").strip()
        clean_desc = (desc or "").strip()
        tag_line = " ".join(f"#{t.lstrip('#').strip()}" for t in (tags or []) if str(t).strip())
        base = clean_title if (not clean_desc or clean_desc == clean_title) else f"{clean_title}\n{clean_desc}"
        if tag_line and "#" not in base:
            return f"{base} {tag_line}".strip()
        return base.strip()

    def prepare_publish_plan(
        self,
        *,
        title: str,
        desc: str,
        tags: list[str],
        video_path: str,
        cover_path: str = "",
        private_status: int = 0,
    ) -> dict[str, Any]:
        """准备官方 CLI 投稿方案：严格核验文件、授权与文案，不做任何远端上传或发布。"""
        st = self.status()
        vp = Path(video_path).expanduser() if video_path else None
        has_video = bool(vp and vp.is_file() and vp.stat().st_size > 0)
        cp = Path(cover_path).expanduser() if cover_path else None
        has_cover = bool(cp and cp.is_file() and cp.stat().st_size > 0)
        final_text = self._compose_douyin_text(title, desc, tags)
        vis_map = {0: "公开可见", 1: "仅自己可见", 2: "好友可见"}

        dry_run_ok = False
        if st["ready"] and has_video and final_text:
            try:
                code, _, _ = self.run_cmd(
                    ["video", "publish", "--file", str(vp), "--title", final_text[:300], "--dry-run"],
                    timeout_s=15.0,
                )
                dry_run_ok = code == 0
            except Exception:
                dry_run_ok = False

        issues: list[str] = []
        if not st["ready"]:
            issues.append(st["hint"])
        if not has_video:
            issues.append("缺少有效的本地视频文件（.mp4 / .mov）")
        if not final_text:
            issues.append("标题/文案不能为空")

        return {
            "ok": bool(st["ready"] and has_video and final_text),
            "transport": "official_cli",
            "platform": self.platform,
            "cliName": self.cli_name,
            "dryRunOk": dry_run_ok,
            "issues": issues,
            "plan": {
                "accountOpenId": st.get("openId") or "",
                "videoPath": str(vp) if vp else "",
                "videoName": vp.name if vp else "",
                "videoSizeMb": round(vp.stat().st_size / (1024 * 1024), 1) if has_video and vp else 0.0,
                "coverPath": str(cp) if (has_cover and cp) else "",
                "coverName": cp.name if (has_cover and cp) else "",
                "title": title,
                "text": final_text,
                "tags": tags,
                "privateStatus": int(private_status),
                "visibilityLabel": vis_map.get(int(private_status), "公开可见"),
            },
        }

    def commit_publish(
        self,
        *,
        title: str,
        desc: str,
        tags: list[str],
        video_path: str,
        cover_path: str = "",
        private_status: int = 0,
        confirmed: bool = False,
        existing_video_id: str = "",
        existing_image_id: str = "",
    ) -> dict[str, Any]:
        """仅在用户明确确认（confirmed=True）后执行：官方上传视频 → 官方上传封面 → 官方投稿。"""
        if not confirmed:
            raise ValueError("安全拦截：必须由用户明确确认最终方案（confirmed=True）才能通过抖音官方 CLI 上传并投稿")

        vp = Path(video_path).expanduser() if video_path else None
        if not existing_video_id and (not vp or not vp.is_file()):
            raise ValueError(f"找不到本地视频文件：{video_path}")
        final_text = self._compose_douyin_text(title, desc, tags)
        if not final_text:
            raise ValueError("投稿标题/文案不能为空")

        # 1. 上传视频（若已有中断保留的 video_id 则直接复用，避免重复上传）
        video_id = (existing_video_id or "").strip()
        if not video_id:
            code_v, res_v, err_v = self.run_cmd(["video", "upload", "--file", str(vp), "--yes"], timeout_s=300.0)
            data_v = res_v.get("data") if isinstance(res_v.get("data"), dict) else {}
            vid_obj = data_v.get("video") if isinstance(data_v.get("video"), dict) else data_v
            video_id = str(vid_obj.get("video_id") or data_v.get("video_id") or "").strip()
            if code_v != 0 or not video_id:
                raise RuntimeError(f"抖音官方 CLI 视频上传失败：{err_v or res_v.get('error') or res_v}")

        # 2. 上传自定义封面（可选，拿到 image_id 传给 custom_cover_image_url）
        image_id = (existing_image_id or "").strip()
        cp = Path(cover_path).expanduser() if cover_path else None
        if not image_id and cp and cp.is_file() and cp.stat().st_size > 0:
            code_i, res_i, err_i = self.run_cmd(["video", "upload-image", "--file", str(cp), "--yes"], timeout_s=90.0)
            data_i = res_i.get("data") if isinstance(res_i.get("data"), dict) else {}
            img_obj = data_i.get("image") if isinstance(data_i.get("image"), dict) else data_i
            image_id = str(img_obj.get("image_id") or data_i.get("image_id") or "").strip()
            if code_i != 0 or not image_id:
                return {
                    "ok": False,
                    "transport": "official_cli",
                    "stage": "cover_upload_failed",
                    "videoId": video_id,
                    "imageId": "",
                    "error": f"封面上传失败（已保留 video_id 供续传，不重复传视频）：{err_i or res_i}",
                }

        # 3. 正式提交投稿（通过临时无 BOM UTF-8 JSON 文件传 --data @FILE）
        body: dict[str, Any] = {
            "video_id": video_id,
            "text": final_text,
            "private_status": int(private_status),
        }
        if image_id:
            body["custom_cover_image_url"] = image_id

        with tempfile.NamedTemporaryFile("w", encoding="utf-8", suffix=".json", delete=False) as tf:
            json.dump(body, tf, ensure_ascii=False)
            tmp_json = tf.name
        try:
            code_p, res_p, err_p = self.run_cmd(["video", "publish", "--data", f"@{tmp_json}", "--yes"], timeout_s=120.0)
        finally:
            try:
                Path(tmp_json).unlink(missing_ok=True)
            except OSError:
                pass

        data_p = res_p.get("data") if isinstance(res_p.get("data"), dict) else {}
        item_id = str(data_p.get("item_id") or data_p.get("video_id") or "").strip()
        share_url = str(data_p.get("share_url") or (f"https://www.douyin.com/video/{item_id}" if item_id.isdigit() else ""))
        ok_pub = bool(code_p == 0 and res_p.get("ok") is not False and (item_id or data_p))

        return {
            "ok": ok_pub,
            "transport": "official_cli",
            "platform": self.platform,
            "videoId": video_id,
            "imageId": image_id,
            "itemId": item_id,
            "shareUrl": share_url,
            "privateStatus": int(private_status),
            "error": "" if ok_pub else f"投稿提交失败（已保留 video_id/image_id）：{err_p or res_p.get('error') or res_p}",
        }

    def collect_followers(self) -> dict[str, Any] | None:
        if not self.status().get("ready"):
            return None
        try:
            code, payload, _ = self.run_cmd(["user", "follower-count"], timeout_s=20.0)
        except Exception:
            return None
        if code != 0 or payload.get("ok") is False:
            return None
        data = payload.get("data") if isinstance(payload.get("data"), dict) else {}
        val = data.get("follower_count")
        if val is None and isinstance(data.get("data"), dict):
            val = data["data"].get("follower_count")
        # 严格校验：0 有效，但绝不把 None/字符串/错误当 0
        if not isinstance(val, int) or isinstance(val, bool) or val < 0:
            return None
        return {"total": val, "source": "official_cli", "note": "抖音官方 CLI 实测粉丝数"}

    def collect_works(self, *, count: int = 20) -> list[dict[str, Any]] | None:
        if not self.status().get("ready"):
            return None
        try:
            code, payload, _ = self.run_cmd(["video", "list", "--count", str(max(1, min(30, int(count))))], timeout_s=25.0)
        except Exception:
            return None
        if code != 0 or payload.get("ok") is False:
            return None
        data = payload.get("data") if isinstance(payload.get("data"), dict) else {}
        raw_list = data.get("list") or data.get("videos") or data.get("VideoList") or data.get("aweme_list") or []
        if not isinstance(raw_list, list):
            return None

        out: list[dict[str, Any]] = []
        for it in raw_list:
            if not isinstance(it, dict):
                continue
            wid = str(it.get("item_id") or it.get("video_id") or it.get("aweme_id") or it.get("VideoId") or "").strip()
            title = str(it.get("title") or it.get("desc") or it.get("Title") or "").strip()
            if not wid and not title:
                continue
            stats = it.get("statistics") if isinstance(it.get("statistics"), dict) else it
            out.append({
                "work_id": wid or title[:32],
                "title": title or wid,
                "published_at": str(it.get("create_time") or it.get("published_at") or it.get("CreateTime") or ""),
                "views": int(stats.get("play_count") or stats.get("views") or 0),
                "likes": int(stats.get("digg_count") or stats.get("likes") or 0),
                "comments": int(stats.get("comment_count") or stats.get("comments") or 0),
                "favorites": int(stats.get("collect_count") or stats.get("favorites") or 0),
                "shares": int(stats.get("share_count") or stats.get("shares") or 0),
                "url": str(it.get("share_url") or (f"https://www.douyin.com/video/{wid}" if wid.isdigit() else "")),
                "source": "official_cli",
            })
        return out


# ── 全局官方 CLI 适配器注册表 ──

ADAPTERS: dict[str, PlatformCLIAdapter] = {}


def register_adapter(adapter: PlatformCLIAdapter) -> None:
    ADAPTERS[adapter.platform] = adapter


def get_adapter(pid: str) -> PlatformCLIAdapter | None:
    return ADAPTERS.get((pid or "").strip().lower())


def list_adapters_status(cfg: dict[str, Any] | None = None) -> dict[str, dict[str, Any]]:
    mode = str((cfg or {}).get("platformTransportMode") or "cli_first").strip().lower()
    out: dict[str, dict[str, Any]] = {}
    for pid, ad in ADAPTERS.items():
        st = ad.status()
        out[pid] = {
            **st,
            "activeTransport": "official_cli" if (mode != "cdp_only" and st["ready"]) else "cdp",
            "mode": mode,
        }
    return out


def resolve_transport(pid: str, cfg: dict[str, Any] | None = None) -> dict[str, Any]:
    """统一通道路由：有官方 CLI 且已授权 → official_cli；否则自动回退 Chrome CDP。"""
    mode = str((cfg or {}).get("platformTransportMode") or "cli_first").strip().lower()
    ad = get_adapter(pid)
    if mode == "cdp_only":
        return {"platform": pid, "transport": "cdp", "mode": mode, "cliInstalled": bool(ad and ad.find_binary()), "reason": "已配置仅用 Chrome CDP"}
    if not ad:
        return {"platform": pid, "transport": "cdp", "mode": mode, "cliInstalled": False, "reason": "该平台暂无官方 CLI，使用 Chrome CDP"}
    st = ad.status()
    if st["ready"]:
        return {
            "platform": pid,
            "transport": "official_cli",
            "mode": mode,
            "cliInstalled": True,
            "cliName": ad.cli_name,
            "openId": st.get("openId") or "",
            "reason": st["hint"],
        }
    return {
        "platform": pid,
        "transport": "cdp",
        "mode": mode,
        "cliInstalled": st["installed"],
        "cliName": ad.cli_name,
        "reason": st["hint"],
    }


# 注册首批官方适配器：抖音
register_adapter(DouyinOpenCLIAdapter())
