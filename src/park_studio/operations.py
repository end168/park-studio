"""Park Studio 运营闭环引擎（抖音评论商机雷达 · 合规回评护栏 · 作品转化效率 · 话术复盘）。

设计原则：
1. 100% 零假数据：所有评论、播放、线索与成交均来自真实 CLI / CDP 与 SQLite 落库。
2. 严守合规红线：
   - 仅回复公域评论，绝不主动向陌生人发私信；
   - 回评前强制走敏感引流词检测（禁止微信/外链/二维码等站外导流词）；
   - 必须由用户明确确认（confirmed=True）才发送真实回复。
3. 形成“好就保留，坏就复盘”的商业闭环：
   流量 → 高意向评论 → 合规承接回复 → 入库咨询客户 → 反向归因到具体作品与话术模板。
"""
from __future__ import annotations

import json
import re
import sqlite3
from datetime import datetime, timezone
from typing import Any

from . import config, db, platform_cli

REPLY_TEMPLATES: dict[str, dict[str, str]] = {
    "dm_guide": {
        "key": "dm_guide",
        "label": "模板 A · 站内私信钩子",
        "desc": "引导对方主动发私信，由你的抖音 AI 分身在私信里 24h 合规承接",
        "text_list": "整理好啦，直接点我头像私信发「清单」，马上发你！",
        "text_consult": "感谢关注！具体方案和细节直接点我头像私信发「咨询」，我马上回你～",
        "text_default": "感谢留言！直接点我头像私信发「了解」，我把整理好的内容发你～",
    },
    "bio_guide": {
        "key": "bio_guide",
        "label": "模板 B · 主页置顶引导",
        "desc": "引导查看主页简介或置顶作品，适合高频求资料/开源地址",
        "text_list": "完整清单和说明我都放在主页简介里啦，有具体问题也可以直接私信我～",
        "text_consult": "主页简介里有完整介绍，也可以直接私信告诉我你的场景，我针对性回你～",
        "text_default": "感谢支持！主页简介和置顶里有更完整的整理，欢迎私信交流～",
    },
    "direct_answer": {
        "key": "direct_answer",
        "label": "模板 C · 真诚答疑转私信",
        "desc": "先肯定问题并邀请私信细聊，适合痛点提问型评论",
        "text_list": "好问题！我把整理好的步骤放在私信里，点我头像发「清单」就能拿到～",
        "text_consult": "你问到点子上了！每个人的情况不太一样，方便点我头像私信发下你的现状，我给你具体建议～",
        "text_default": "好问题！这个细节我下期专门拆一讲，急用的话可以直接私信把场景发我～",
    },
}

_LIST_KEYWORDS = (
    "清单", "列表", "文档", "链接", "地址", "github", "开源", "安装包", "发我", "求发",
    "怎么装", "怎么用", "教程", "资料", "工具", "脚本", "模板", "skill", "cli", "工作台",
    "求分享", "怎么下", "哪里下", "求链接", "求一份", "发一份",
)
_CONSULT_KEYWORDS = (
    "多少钱", "价格", "报价", "收费", "付费", "怎么买", "购买", "咨询", "陪跑", "1v1",
    "一对一", "报名", "课程", "会员", "服务", "怎么收费", "能教", "带带",
)
_COOP_KEYWORDS = (
    "合作", "商务", "联系", "对接", "定制", "代做", "企业", "外包", "约聊", "私聊", "私信你",
)
_QUESTION_HINTS = (
    "?", "？", "怎么", "如何", "为什么", "为啥", "能不能", "可以吗", "请问",
    "有没有", "区别", "封号", "风控", "卡住", "报错", "失败", "支持吗", "行不行",
)

# 站外导流高危词（评论区严禁出现，防限流/封号）
_UNSAFE_PATTERNS: list[tuple[str, str]] = [
    (r"(微信|微信号|v信|vx|加v|加微|wechat|绿泡泡)", "包含微信/站外联系方式引流词，评论区易触发限流或违规"),
    (r"(https?://|www\.|\.com\b|\.cn\b|\.io\b)", "包含外部网址链接，抖音评论区禁止直接贴外链"),
    (r"(qq群|加qq|加群|拉群|二维码|扫码加|公众号|小红书找|b站找)", "包含跨平台或拉群导流词，建议改为引导抖音站内私信"),
    (r"(1[3-9]\d{9})", "疑似包含手机号，存在隐私与违规引流风险"),
]


def check_reply_compliance(text: str) -> dict[str, Any]:
    """检测评论回复草稿是否包含站外引流高危词。"""
    s = (text or "").strip()
    warnings: list[str] = []
    for pat, msg in _UNSAFE_PATTERNS:
        if re.search(pat, s, flags=re.IGNORECASE):
            warnings.append(msg)
    return {"safe": len(warnings) == 0, "warnings": warnings}


def classify_comment(text: str) -> dict[str, Any]:
    """将一条真实评论分类为 high_intent（高意向潜客）/ question（痛点提问）/ general（普通互动）。"""
    raw = (text or "").strip()
    low = raw.lower()
    if any(k in low for k in _CONSULT_KEYWORDS):
        return {"intent": "high_intent", "tag": "问价格/咨询", "score": 95, "templateKey": "dm_guide"}
    if any(k in low for k in _COOP_KEYWORDS):
        return {"intent": "high_intent", "tag": "求合作/对接", "score": 92, "templateKey": "dm_guide"}
    if any(k in low for k in _LIST_KEYWORDS):
        return {"intent": "high_intent", "tag": "求清单/教程", "score": 88, "templateKey": "dm_guide"}
    if len(raw) >= 6 and any(k in low for k in _QUESTION_HINTS):
        return {"intent": "question", "tag": "痛点提问", "score": 65, "templateKey": "direct_answer"}
    return {"intent": "general", "tag": "泛互动", "score": 20, "templateKey": "bio_guide"}


def build_compliant_draft(tag: str, template_key: str = "dm_guide") -> str:
    tpl = REPLY_TEMPLATES.get(template_key) or REPLY_TEMPLATES["dm_guide"]
    if tag in ("问价格/咨询", "求合作/对接"):
        return tpl["text_consult"]
    if tag == "求清单/教程":
        return tpl["text_list"]
    return tpl["text_default"]


def sync_douyin_comments(
    conn: sqlite3.Connection,
    cfg: dict[str, Any] | None = None,
    *,
    limit_works: int = 8,
    page_size: int = 30,
) -> dict[str, Any]:
    """从抖音官方 CLI 拉取近期作品的真实评论，分类高意向潜客与痛点提问，并同步到首页收件箱。"""
    ad = platform_cli.get_adapter("douyin")
    if not ad or not ad.status().get("ready"):
        return {"ok": False, "synced": 0, "highIntentNew": 0, "error": "抖音官方 CLI 尚未扫码授权就绪，请先在「系统」页连接"}

    # 先确保有最新作品列表（若本地还没采过作品，顺手从 CLI 拉一次）
    work_rows = conn.execute(
        "SELECT work_id, title FROM platform_works WHERE platform='douyin' ORDER BY published_ts DESC, collected_at DESC LIMIT ?",
        (max(1, min(20, int(limit_works))),),
    ).fetchall()
    if not work_rows:
        cli_works = ad.collect_works(count=max(5, int(limit_works))) or []
        if cli_works:
            from . import metrics
            norm = []
            for item in cli_works:
                pub_raw = item.get("published_at") or ""
                pub_ts = int(item.get("published_ts") or (int(pub_raw) if str(pub_raw).isdigit() else 0))
                pub_day = datetime.fromtimestamp(pub_ts, timezone.utc).strftime("%Y-%m-%d") if pub_ts else str(pub_raw)[:10]
                norm.append({**item, "platform": "douyin", "published_at": pub_day, "published_ts": pub_ts})
            metrics.upsert_works(conn, norm)
            work_rows = conn.execute(
                "SELECT work_id, title FROM platform_works WHERE platform='douyin' ORDER BY published_ts DESC, collected_at DESC LIMIT ?",
                (max(1, min(20, int(limit_works))),),
            ).fetchall()

    now_iso = db.now_iso()
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    synced = 0
    high_intent_new = 0
    errors: list[str] = []

    for wr in work_rows:
        wid = str(wr["work_id"])
        wtitle = str(wr["title"] or wid)
        if not wid.isdigit():
            continue
        res = ad.list_comments(wid, page_size=page_size)
        if not res.get("ok"):
            errors.append(f"{wtitle[:18]}: {res.get('error') or '拉取失败'}")
            continue
        for cm in res.get("comments") or []:
            cid = str(cm["comment_id"])
            text = str(cm["text"])
            cls = classify_comment(text)
            draft = build_compliant_draft(cls["tag"], cls["templateKey"])
            existed = conn.execute(
                "SELECT status, draft_reply, template_key FROM comment_leads WHERE platform='douyin' AND work_id=? AND comment_id=?",
                (wid, cid),
            ).fetchone()
            if existed:
                conn.execute(
                    """UPDATE comment_leads
                       SET work_title=?, author_name=?, text=?, digg_count=?, reply_count=?,
                           comment_ts=?, intent=?, intent_tag=?, intent_score=?, collected_at=?, updated_at=?
                       WHERE platform='douyin' AND work_id=? AND comment_id=?""",
                    (
                        wtitle, cm["nickname"], text, int(cm["digg_count"]), int(cm["reply_count"]),
                        int(cm["create_time"]), cls["intent"], cls["tag"], int(cls["score"]),
                        now_iso, now_iso, wid, cid,
                    ),
                )
            else:
                conn.execute(
                    """INSERT INTO comment_leads(
                         platform, work_id, comment_id, work_title, author_name, text,
                         digg_count, reply_count, comment_ts, intent, intent_tag, intent_score,
                         status, draft_reply, template_key, collected_at, updated_at
                       ) VALUES ('douyin',?,?,?,?,?,?,?,?,?,?,?,'pending',?,?,?,?)""",
                    (
                        wid, cid, wtitle, cm["nickname"], text,
                        int(cm["digg_count"]), int(cm["reply_count"]), int(cm["create_time"]),
                        cls["intent"], cls["tag"], int(cls["score"]),
                        draft, cls["templateKey"], now_iso, now_iso,
                    ),
                )
                if cls["intent"] == "high_intent":
                    high_intent_new += 1
            synced += 1

    conn.execute("INSERT OR REPLACE INTO kv(k, v) VALUES ('ops_last_comment_sync', ?)", (now_str,))
    # 若发现新高意向潜客，推送一条聚合提醒到首页收件箱（去重）
    if high_intent_new > 0:
        dedup = f"ops_high_intent:{now_str[:13]}"
        conn.execute(
            """INSERT INTO inbox_items(dedup_key, kind, severity, title, body, route, payload_json, status, created_at, updated_at)
               VALUES (?, 'ops_lead', 'high', ?, ?, '#ops', ?, 'unread', ?, ?)
               ON CONFLICT(dedup_key) DO UPDATE SET title=excluded.title, body=excluded.body, updated_at=excluded.updated_at""",
            (
                dedup,
                f"抖音评论区发现 {high_intent_new} 位新高意向潜客",
                "已为你生成合规站内私信引导草稿，前往「运营 → 评论雷达」一键确认回复并记入客户。",
                json.dumps({"highIntentNew": high_intent_new, "synced": synced}, ensure_ascii=False),
                now_iso,
                now_iso,
            ),
        )
    db.log_event(conn, "运营", "抖音", "评论商机扫描", f"扫描 {len(work_rows)} 条作品 · {synced} 条评论 · 新增 {high_intent_new} 高意向")
    conn.commit()
    return {
        "ok": True,
        "worksScanned": len(work_rows),
        "synced": synced,
        "highIntentNew": high_intent_new,
        "errors": errors,
        "lastSyncAt": now_str,
        "overview": build_ops_overview(conn, cfg),
    }


def reply_to_lead(
    conn: sqlite3.Connection,
    *,
    work_id: str,
    comment_id: str,
    text: str,
    template_key: str = "custom",
    confirmed: bool = False,
) -> dict[str, Any]:
    """在用户确认后通过抖音官方 CLI 发送合规评论回复，并记录话术归因。"""
    if not confirmed:
        raise ValueError("安全拦截：请确认回复内容（confirmed=True）后再发送")
    clean = (text or "").strip()
    if not clean:
        raise ValueError("回复内容不能为空")
    comp = check_reply_compliance(clean)
    if not comp["safe"]:
        raise ValueError(f"合规拦截：{'；'.join(comp['warnings'])}")

    ad = platform_cli.get_adapter("douyin")
    if not ad:
        raise RuntimeError("未找到抖音官方 CLI 适配器")
    res = ad.reply_comment(work_id, comment_id, clean, confirmed=True)
    if not res.get("ok"):
        raise RuntimeError(res.get("error") or "发送评论回复失败")

    now_iso = db.now_iso()
    conn.execute(
        """UPDATE comment_leads
           SET status=CASE WHEN status='converted' THEN 'converted' ELSE 'replied' END,
               draft_reply=?, template_key=?, replied_text=?, replied_at=?, updated_at=?
           WHERE platform='douyin' AND work_id=? AND comment_id=?""",
        (clean, template_key or "custom", clean, now_iso, now_iso, str(work_id), str(comment_id)),
    )
    db.log_event(conn, "运营", "抖音", "合规回复评论", f"模板 {template_key} · {clean[:28]}")
    conn.commit()
    return {"ok": True, "reply": res, "overview": build_ops_overview(conn)}


def convert_lead_to_client(
    conn: sqlite3.Connection,
    *,
    work_id: str,
    comment_id: str,
    niche: str = "抖音潜客",
    amount: int = 0,
    next_step: str = "已引导私信，跟进需求与方案",
) -> dict[str, Any]:
    """一键将评论区高意向潜客转入咨询客户 CRM，并自动绑定来源作品与回复话术归因。"""
    row = conn.execute(
        "SELECT * FROM comment_leads WHERE platform='douyin' AND work_id=? AND comment_id=?",
        (str(work_id), str(comment_id)),
    ).fetchone()
    if not row:
        raise KeyError("未找到对应评论线索")
    if row["client_id"]:
        ex = conn.execute("SELECT * FROM clients WHERE id=?", (row["client_id"],)).fetchone()
        if ex:
            return {"ok": True, "alreadyExists": True, "client": dict(ex), "overview": build_ops_overview(conn)}

    now_iso = db.now_iso()
    wtitle = str(row["work_title"] or work_id)[:24]
    tpl_label = (REPLY_TEMPLATES.get(row["template_key"]) or {}).get("label") or row["template_key"] or "手动"
    source = f"抖音评论 · {wtitle}"
    note = f"意图：{row['intent_tag']}｜原评：{str(row['text'])[:80]}｜话术：{tpl_label}"
    cur = conn.execute(
        "INSERT INTO clients(name, niche, stage, amount, source, next_step, note, created_at) VALUES (?,?,?,?,?,?,?,?)",
        (str(row["author_name"] or "抖音用户"), niche, "新线索", int(amount), source, next_step, note, now_iso),
    )
    cid = int(cur.lastrowid)
    conn.execute(
        "UPDATE comment_leads SET status='converted', client_id=?, updated_at=? WHERE platform='douyin' AND work_id=? AND comment_id=?",
        (cid, now_iso, str(work_id), str(comment_id)),
    )
    db.log_event(conn, "运营", "抖音", "评论线索入库客户", f"{row['author_name']} ← {wtitle}")
    conn.commit()
    client_obj = {
        "id": cid,
        "name": str(row["author_name"] or "抖音用户"),
        "niche": niche,
        "stage": "新线索",
        "amount": int(amount),
        "source": source,
        "next": next_step,
        "note": note,
    }
    return {"ok": True, "client": client_obj, "overview": build_ops_overview(conn)}


def convert_lead_to_topic(conn: sqlite3.Connection, *, work_id: str, comment_id: str) -> dict[str, Any]:
    """一键将评论区真实痛点提问转为下一期选题池条目。"""
    row = conn.execute(
        "SELECT * FROM comment_leads WHERE platform='douyin' AND work_id=? AND comment_id=?",
        (str(work_id), str(comment_id)),
    ).fetchone()
    if not row:
        raise KeyError("未找到对应评论")
    if row["topic_id"]:
        return {"ok": True, "alreadyExists": True, "topicId": int(row["topic_id"]), "overview": build_ops_overview(conn)}

    now_iso = db.now_iso()
    q_txt = str(row["text"]).strip()
    title = q_txt[:36] + ("…" if len(q_txt) > 36 else "")
    source_ref = f"抖音评论痛点 · {str(row['work_title'] or work_id)[:24]}（@{row['author_name']}）"
    body = f"来自真实观众提问（@{row['author_name']}）：\n> {q_txt}\n\n来源作品：{row['work_title']}\n"
    cur = conn.execute(
        "INSERT INTO topics(title, stage, score, source_ref, body, created_at, updated_at) VALUES (?,'写',16,?,?,?,?)",
        (title, source_ref, body, now_iso, now_iso),
    )
    tid = int(cur.lastrowid)
    conn.execute(
        "UPDATE comment_leads SET topic_id=?, updated_at=? WHERE platform='douyin' AND work_id=? AND comment_id=?",
        (tid, now_iso, str(work_id), str(comment_id)),
    )
    db.log_event(conn, "运营", "抖音", "评论痛点转选题", title)
    conn.commit()
    return {"ok": True, "topicId": tid, "title": title, "overview": build_ops_overview(conn)}


def build_ops_overview(conn: sqlite3.Connection, cfg: dict[str, Any] | None = None) -> dict[str, Any]:
    """聚合运营闭环全景：4 步真实漏斗 + 单条作品转化效率榜 + 话术 A/B 复盘 + 评论商机列表。"""
    works = [
        dict(r)
        for r in conn.execute(
            "SELECT work_id, title, url, published_at, published_ts, views, likes, comments, favorites, shares FROM platform_works WHERE platform='douyin' ORDER BY published_ts DESC, collected_at DESC"
        ).fetchall()
    ]
    leads_rows = [
        dict(r)
        for r in conn.execute(
            """SELECT * FROM comment_leads WHERE platform='douyin'
               ORDER BY
                 CASE status WHEN 'pending' THEN 0 WHEN 'replied' THEN 1 WHEN 'converted' THEN 2 ELSE 3 END,
                 intent_score DESC, digg_count DESC, comment_ts DESC"""
        ).fetchall()
    ]
    clients_rows = [dict(r) for r in conn.execute("SELECT * FROM clients ORDER BY id DESC").fetchall()]
    last_sync_row = conn.execute("SELECT v FROM kv WHERE k='ops_last_comment_sync'").fetchone()
    last_sync = str(last_sync_row["v"]) if last_sync_row else ""

    # 聚合每个作品的评论意向与转化
    by_work: dict[str, dict[str, Any]] = {}
    for w in works:
        by_work[str(w["work_id"])] = {
            "workId": str(w["work_id"]),
            "title": str(w["title"]),
            "url": str(w["url"] or ""),
            "publishedAt": str(w["published_at"] or ""),
            "views": int(w["views"] or 0),
            "likes": int(w["likes"] or 0),
            "commentsTotal": int(w["comments"] or 0),
            "scannedComments": 0,
            "highIntent": 0,
            "questions": 0,
            "replied": 0,
            "converted": 0,
        }

    tpl_agg: dict[str, dict[str, Any]] = {}
    leads_out: list[dict[str, Any]] = []
    high_intent_total = 0
    high_intent_pending = 0
    high_intent_replied = 0
    questions_total = 0
    converted_from_comments = 0

    for r in leads_rows:
        wid = str(r["work_id"])
        if wid not in by_work:
            by_work[wid] = {
                "workId": wid,
                "title": str(r["work_title"] or wid),
                "url": f"https://www.douyin.com/video/{wid}" if wid.isdigit() else "",
                "publishedAt": "",
                "views": 0,
                "likes": 0,
                "commentsTotal": 0,
                "scannedComments": 0,
                "highIntent": 0,
                "questions": 0,
                "replied": 0,
                "converted": 0,
            }
        bw = by_work[wid]
        bw["scannedComments"] += 1
        if r["intent"] == "high_intent":
            high_intent_total += 1
            bw["highIntent"] += 1
            if r["status"] == "pending":
                high_intent_pending += 1
            if r["status"] in ("replied", "converted") or r["replied_at"]:
                high_intent_replied += 1
        elif r["intent"] == "question":
            questions_total += 1
            bw["questions"] += 1

        if r["replied_at"] or r["status"] in ("replied", "converted"):
            bw["replied"] += 1
            tkey = str(r["template_key"] or "custom")
            ta = tpl_agg.setdefault(
                tkey,
                {
                    "key": tkey,
                    "label": (REPLY_TEMPLATES.get(tkey) or {}).get("label") or "自定义回复",
                    "sent": 0,
                    "converted": 0,
                },
            )
            ta["sent"] += 1
            if r["client_id"] or r["status"] == "converted":
                ta["converted"] += 1

        if r["client_id"] or r["status"] == "converted":
            converted_from_comments += 1
            bw["converted"] += 1

        comp = check_reply_compliance(str(r["draft_reply"] or ""))
        leads_out.append({
            "workId": wid,
            "commentId": str(r["comment_id"]),
            "workTitle": str(r["work_title"] or bw["title"]),
            "authorName": str(r["author_name"] or "抖音用户"),
            "text": str(r["text"]),
            "diggCount": int(r["digg_count"] or 0),
            "replyCount": int(r["reply_count"] or 0),
            "commentTs": int(r["comment_ts"] or 0),
            "intent": str(r["intent"]),
            "intentTag": str(r["intent_tag"]),
            "intentScore": int(r["intent_score"] or 0),
            "status": str(r["status"]),
            "draftReply": str(r["draft_reply"] or ""),
            "templateKey": str(r["template_key"] or "dm_guide"),
            "repliedText": str(r["replied_text"] or ""),
            "repliedAt": str(r["replied_at"] or ""),
            "clientId": r["client_id"],
            "topicId": r["topic_id"],
            "compliance": comp,
        })

    # 单条作品转化效率榜（按高意向数、千播意向率排序，突出“少播高转 > 高播零转”）
    work_efficiency: list[dict[str, Any]] = []
    for bw in by_work.values():
        views = bw["views"]
        hi = bw["highIntent"]
        sc = bw["scannedComments"]
        conv = bw["converted"]
        intent_per_1k = round((hi / views) * 1000, 2) if views > 0 else None
        intent_share = round((hi / sc) * 100, 1) if sc > 0 else 0.0
        if conv > 0 or hi >= 3 or (intent_per_1k is not None and intent_per_1k >= 1.0):
            verdict, verdict_label, verdict_cls = "keep", "高转化 · 保留复制", "good"
        elif views >= 3000 and sc >= 5 and hi == 0:
            verdict, verdict_label, verdict_cls = "revisit", "高播低转 · 复盘钩子", "warn"
        elif hi > 0:
            verdict, verdict_label, verdict_cls = "promising", "有意向 · 继续承接", "accent"
        else:
            verdict, verdict_label, verdict_cls = "watch", "待扫描/观察", ""
        work_efficiency.append({
            **bw,
            "intentPer1k": intent_per_1k,
            "intentShare": intent_share,
            "verdict": verdict,
            "verdictLabel": verdict_label,
            "verdictCls": verdict_cls,
        })
    work_efficiency.sort(key=lambda x: (x["converted"], x["highIntent"], x["intentPer1k"] or 0.0, x["scannedComments"], x["views"]), reverse=True)

    # 话术模板复盘
    template_stats = []
    for t in tpl_agg.values():
        rate = round((t["converted"] / t["sent"]) * 100, 1) if t["sent"] > 0 else 0.0
        template_stats.append({
            **t,
            "convRate": rate,
            "verdict": "保留" if (t["converted"] > 0 and rate >= 15.0) else ("观察中" if t["sent"] < 5 else "建议优化"),
        })
    template_stats.sort(key=lambda x: (x["converted"], x["sent"]), reverse=True)

    total_views = sum(int(w["views"] or 0) for w in works)
    total_scanned = len(leads_rows)
    total_clients = len(clients_rows)
    won_clients = sum(1 for c in clients_rows if c.get("stage") == "已成交")
    won_amount = sum(int(c.get("amount") or 0) for c in clients_rows if c.get("stage") == "已成交")

    funnel = {
        "totalViews": total_views,
        "worksCount": len(works),
        "scannedComments": total_scanned,
        "highIntent": high_intent_total,
        "highIntentPending": high_intent_pending,
        "highIntentReplied": high_intent_replied,
        "questions": questions_total,
        "convertedFromComments": converted_from_comments,
        "totalClients": total_clients,
        "wonClients": won_clients,
        "wonAmount": won_amount,
        "intentPer1kViews": round((high_intent_total / total_views) * 1000, 2) if total_views > 0 else None,
        "intentSharePct": round((high_intent_total / total_scanned) * 100, 1) if total_scanned > 0 else 0.0,
        "replyRatePct": round((high_intent_replied / high_intent_total) * 100, 1) if high_intent_total > 0 else 0.0,
        "leadToClientPct": round((converted_from_comments / high_intent_total) * 100, 1) if high_intent_total > 0 else 0.0,
    }

    return {
        "funnel": funnel,
        "workEfficiency": work_efficiency[:15],
        "templateStats": template_stats,
        "leads": leads_out[:120],
        "templates": list(REPLY_TEMPLATES.values()),
        "lastSyncAt": last_sync,
    }
