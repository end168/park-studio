"""测试：真实抖音 CLI 作品结构解析、CLI+CDP 无损融合、运营漏斗与评论商机闭环、AI 分身接口护栏。"""
from __future__ import annotations

import asyncio
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from park_studio import app as app_mod, cdp, config, db, metrics, operations, platform_cli


def test_real_douyin_aweme_list_schema_and_non_clobber_views(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("PARK_STUDIO_DATA", str(tmp_path / "data"))
    config.save_config({"obsidianPath": str(tmp_path / "empty"), "platformTransportMode": "cli_first"})
    conn = db.connect(tmp_path / "data" / "studio.db")
    db.init_db(conn)

    # 1. 先存入一条已有 CDP 播放量与 2s/5s 留存的抖音作品
    metrics.upsert_works(conn, [{
        "platform": "douyin",
        "work_id": "7698554777763990822",
        "title": "如果AI有你的手脚，他会比你赚更多吗",
        "published_at": "2026-11-20",
        "published_ts": 1792459468,
        "views": 48500,
        "likes": 310,
        "comments": 20,
        "favorites": 180,
        "shares": 45,
        "raw": {"ret_2s": 69.2, "ret_5s": 46.8, "fans_gain": 142},
    }])

    ad = platform_cli.get_adapter("douyin")
    assert ad is not None
    monkeypatch.setattr(ad, "status", lambda use_cache=True: {"platform": "douyin", "installed": True, "loggedIn": True, "ready": True, "openId": "o1", "hint": "就绪"})

    # 2. 模拟真实 douyin-open-cli video list 的 AwemeList 嵌套响应（无 play_count）
    real_payload = {
        "ok": True,
        "data": {
            "err_no": 0,
            "data": {
                "AwemeList": [{
                    "ItemInfo": {
                        "BaseInfo": {
                            "Id": 7698554777763990822,
                            "CreateTime": 1792459468,
                            "ItemTitle": "如果AI有你的手脚，他会比你赚更多吗",
                        },
                        "ShareInfo": {"Url": "https://www.iesdouyin.com/share/video/7698554777763990822/"},
                        "StatisticsInfo": {
                            "DiggCountI64": 520,
                            "CommentCountI64": 53,
                            "ShareCountI64": 88,
                            "CollectCount": 290,
                        },
                    }
                }]
            },
        },
    }
    monkeypatch.setattr(ad, "run_cmd", lambda args, timeout_s=30.0: (0, real_payload, ""))
    # Chrome 离线时不应强拉 Chrome，且不得把已有播放量覆盖为 0
    monkeypatch.setattr(cdp, "chrome_status", lambda cfg=None: {"online": False, "port": 9333})
    monkeypatch.setattr(cdp, "ensure_chrome", lambda *a, **kw: (_ for _ in ()).throw(AssertionError("Chrome 离线时不应强拉")))

    works = ad.collect_works(count=5)
    assert works and len(works) == 1
    assert works[0]["work_id"] == "7698554777763990822"
    assert works[0]["likes"] == 520
    assert works[0]["comments"] == 53
    assert works[0]["views"] == 0

    res = asyncio.run(metrics.collect_all_works(conn, cfg={"platformTransportMode": "cli_first"}, target_platforms=["douyin"]))
    assert res["platforms"]["douyin"]["transport"] == "official_cli"
    row = conn.execute("SELECT views, likes, comments, raw_json FROM platform_works WHERE platform='douyin' AND work_id='7698554777763990822'").fetchone()
    assert row["views"] == 48500  # 历史播放量完好保留，绝不被 0 覆盖
    assert row["likes"] == 520    # 最新互动已同步
    assert row["comments"] == 53
    raw = json.loads(row["raw_json"])
    assert raw["ret_2s"] == 69.2  # 历史 2s/5s 留存完好保留
    assert raw["ret_5s"] == 46.8


def test_comment_classification_and_compliance_guardrail() -> None:
    c1 = operations.classify_comment("功能清单发我一份")
    assert c1["intent"] == "high_intent" and c1["tag"] == "求清单/教程"

    c2 = operations.classify_comment("请问1v1咨询怎么收费多少钱")
    assert c2["intent"] == "high_intent" and c2["tag"] == "问价格/咨询"

    c3 = operations.classify_comment("这个接入抖音会不会封号啊？")
    assert c3["intent"] == "question" and c3["tag"] == "痛点提问"

    c4 = operations.classify_comment("太牛了支持")
    assert c4["intent"] == "general"

    assert operations.check_reply_compliance("整理好了，点我头像私信发「清单」马上发你")["safe"] is True
    assert operations.check_reply_compliance("加我微信 abc123 发你")["safe"] is False
    assert operations.check_reply_compliance("点击 https://example.com 领取")["safe"] is False
    assert operations.check_reply_compliance("电话 13800138000 联系")["safe"] is False


def test_operations_end_to_end_closed_loop_api(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("PARK_STUDIO_DATA", str(tmp_path / "data"))
    config.save_config({"obsidianPath": str(tmp_path / "empty")})
    db_file = tmp_path / "data" / "studio.db"
    client = TestClient(app_mod.create_app(db_file, start_proactive=False))

    # 写入 1 条真实抖音作品
    conn = db.connect(db_file)
    metrics.upsert_works(conn, [{
        "platform": "douyin",
        "work_id": "7698554777763990822",
        "title": "如果AI有你的手脚，他会比你赚更多吗",
        "published_at": "2026-11-20",
        "published_ts": 1792459468,
        "views": 10000,
        "likes": 400,
        "comments": 53,
    }])
    conn.close()

    ad = platform_cli.get_adapter("douyin")
    assert ad is not None
    monkeypatch.setattr(ad, "status", lambda use_cache=True: {"platform": "douyin", "installed": True, "loggedIn": True, "ready": True, "openId": "o1", "hint": "就绪"})
    monkeypatch.setattr(ad, "list_comments", lambda vid, page_size=30, cursor=0: {
        "ok": True,
        "total": 3,
        "comments": [
            {"comment_id": "c1", "video_id": vid, "nickname": "老板甲", "text": "功能清单求发一份！", "digg_count": 5, "reply_count": 0, "create_time": 1796300000},
            {"comment_id": "c2", "video_id": vid, "nickname": "提问乙", "text": "这个怎么部署到自己电脑上呀？", "digg_count": 2, "reply_count": 0, "create_time": 1796300100},
            {"comment_id": "c3", "video_id": vid, "nickname": "围观丙", "text": "厉害了", "digg_count": 1, "reply_count": 0, "create_time": 1796300200},
        ],
    })
    monkeypatch.setattr(ad, "reply_comment", lambda vid, cid, text, confirmed=False: {"ok": True, "videoId": vid, "commentId": cid, "text": text})

    # 1. 扫描评论
    r_sync = client.post("/api/ops/comments/sync", json={"limitWorks": 5})
    assert r_sync.status_code == 200
    body = r_sync.json()
    assert body["ok"] is True
    assert body["synced"] == 3
    assert body["highIntentNew"] == 1
    assert body["overview"]["funnel"]["highIntent"] == 1
    assert body["overview"]["funnel"]["intentPer1kViews"] == 0.1

    # 2. 未确认或含违规词时必须拦截
    r_unconf = client.post("/api/ops/comments/reply", json={"workId": "7698554777763990822", "commentId": "c1", "text": "私信我", "confirmed": False})
    assert r_unconf.status_code == 400
    r_unsafe = client.post("/api/ops/comments/reply", json={"workId": "7698554777763990822", "commentId": "c1", "text": "加我微信发你", "confirmed": True})
    assert r_unsafe.status_code == 400

    # 3. 合规确认回复
    r_rep = client.post("/api/ops/comments/reply", json={
        "workId": "7698554777763990822",
        "commentId": "c1",
        "text": "整理好啦，点我头像私信发「清单」马上发你！",
        "templateKey": "dm_guide",
        "confirmed": True,
    })
    assert r_rep.status_code == 200
    assert r_rep.json()["overview"]["funnel"]["highIntentReplied"] == 1

    # 4. 一键转咨询客户 CRM + 一键转痛点选题
    r_cli = client.post("/api/ops/comments/to-client", json={"workId": "7698554777763990822", "commentId": "c1"})
    assert r_cli.status_code == 200
    assert r_cli.json()["client"]["name"] == "老板甲"
    assert "如果AI有你的手脚" in r_cli.json()["client"]["source"]
    assert r_cli.json()["overview"]["funnel"]["convertedFromComments"] == 1
    assert r_cli.json()["overview"]["templateStats"][0]["converted"] == 1

    r_top = client.post("/api/ops/comments/to-topic", json={"workId": "7698554777763990822", "commentId": "c2"})
    assert r_top.status_code == 200
    assert r_top.json()["topicId"] > 0

    # 5. AI 分身场景接口护栏：拒绝群聊与未确认写入
    r_grp = client.post("/api/ops/avatar/scene", json={"scene": "im_group_chat", "enable": True, "confirmed": True})
    assert r_grp.status_code == 400
    r_av_no = client.post("/api/ops/avatar/scene", json={"scene": "format", "enable": True, "confirmed": False})
    assert r_av_no.status_code == 400
