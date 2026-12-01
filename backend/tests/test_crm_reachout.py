"""Automated Verification Suite for Intermaven Smart CRM & Reachout Wizard."""
import os
import sys
import uuid
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from server import app  # noqa: E402
from config import db  # noqa: E402

client = TestClient(app)


@pytest.fixture
def cleanup_ids():
    created_groups = []
    created_campaigns = []
    yield {"groups": created_groups, "campaigns": created_campaigns}
    from bson import ObjectId

    for gid in created_groups:
        try:
            db.crm_target_groups.delete_one({"_id": ObjectId(gid)})
        except Exception:
            pass
    for cid in created_campaigns:
        try:
            db.crm_campaigns.delete_one({"_id": ObjectId(cid)})
            db.campaign_sends.delete_many({"campaign_id": cid})
            db.crm_reachout_links.delete_many({"campaign_id": cid})
            db.crm_reachout_activity.delete_many({"campaign_id": cid})
        except Exception:
            pass


def test_email_only_target_group_rejects_phone_fields(cleanup_ids):
    # Reject phone_number at creation
    res = client.post(
        "/api/crm/target-groups",
        json={
            "name": f"Bad Group {uuid.uuid4().hex[:6]}",
            "entries": [{"name": "Alice", "email": "alice@example.com", "phone_number": "+15551234"}],
        },
    )
    assert res.status_code == 400
    assert "not permitted" in res.json()["detail"].lower()

    # Valid email-only creation
    ok_res = client.post(
        "/api/crm/target-groups",
        json={
            "name": f"Clean Group {uuid.uuid4().hex[:6]}",
            "description": "Email only test",
            "entries": [{"name": "Bob", "email": "bob@example.com"}],
        },
    )
    assert ok_res.status_code == 201
    group = ok_res.json()
    cleanup_ids["groups"].append(group["id"])
    assert group["channel_policy"] == "email_only"
    assert group["member_count"] == 1

    # Reject whatsapp on entry add
    bad_ent = client.post(
        f"/api/crm/target-groups/{group['id']}/entries",
        json={"name": "Carol", "email": "carol@example.com", "whatsapp": "+15559999"},
    )
    assert bad_ent.status_code == 400


def test_csv_import_strips_phone_and_deduplicates(cleanup_ids):
    csv_text = "name,email,phone,whatsapp\nJane,jane@example.com,+123456,+123456\nJane Dup,jane@example.com,+999,\nMark,mark@example.com,+555,\n"
    res = client.post(
        "/api/crm/target-groups/import",
        json={
            "name": f"Imported {uuid.uuid4().hex[:6]}",
            "content": csv_text,
            "format_hint": "csv",
            "mode": "new",
        },
    )
    assert res.status_code == 201
    data = res.json()
    group = data.get("group") or data
    cleanup_ids["groups"].append(group["id"])
    assert group["member_count"] == 2
    for ent in group["entries"]:
        assert "phone" not in ent
        assert "whatsapp" not in ent


def test_campaign_rejects_sms_whatsapp_and_preview_free_rsvp():
    bad_camp = client.post(
        "/api/crm/campaigns",
        json={
            "title": "Bad SMS Campaign",
            "subject": "Hello",
            "body": "Body",
            "channels": ["email", "sms"],
        },
    )
    assert bad_camp.status_code == 400
    assert "email" in bad_camp.json()["detail"].lower()

    prev = client.post(
        "/api/crm/campaigns/preview",
        json={
            "promotion_type": "event",
            "subject": "Free RSVP to {{event_title}}",
            "body": "<p>Hi {{name}}, join us!</p>",
            "sample_recipient_name": "Nia",
            "sample_recipient_email": "nia@example.com",
            "event_doc": {
                "id": "ev_free_test",
                "title": "Acoustic Night",
                "artist": "Nia",
                "date_display": "Fri 8pm",
                "venue": "Studio A",
                "payment_mode": "free_rsvp",
            },
        },
    )
    assert prev.status_code == 200
    html = prev.json()["html"]
    assert "RSVP Now" in html
    assert "Buy Ticket Now" not in html


def test_campaign_dispatch_tracking_and_resolve(cleanup_ids):
    tg_res = client.post(
        "/api/crm/target-groups",
        json={
            "name": f"Dispatch Group {uuid.uuid4().hex[:6]}",
            "entries": [
                {"name": "Fan One", "email": "fan1@example.com"},
                {"name": "Fan Two", "email": "fan2@example.com"},
            ],
        },
    )
    assert tg_res.status_code == 201
    tg_id = tg_res.json()["id"]
    cleanup_ids["groups"].append(tg_id)

    camp_res = client.post(
        "/api/crm/campaigns",
        json={
            "title": "Parity Test Campaign",
            "subject": "Welcome {{name}}",
            "body": "<p>Hello {{name}}, check out TuneMavens!</p>",
            "target_group_id": tg_id,
            "promotion_type": "persona_intro",
            "target_persona": "creator",
            "channels": ["email"],
            "dispatch_now": True,
        },
    )
    assert camp_res.status_code == 200
    disp = camp_res.json()
    cid = disp["campaign_id"]
    cleanup_ids["campaigns"].append(cid)
    assert disp["status"] == "dispatched"
    assert disp["recipient_count"] == 2
    assert disp["sent_count"] == 2
    assert len(disp["reachout_tokens"]) == 2

    tok = disp["reachout_tokens"][0]["token"]
    res_click = client.get(f"/api/crm/reachout/resolve/{tok}")
    assert res_click.status_code == 200
    assert res_click.json()["clicks"] >= 1
    assert "tm_reachout_token" in res_click.cookies

    # List campaigns includes tracking_rates
    list_res = client.get("/api/crm/campaigns")
    assert list_res.status_code == 200
    found = next((c for c in list_res.json()["campaigns"] if c["id"] == cid), None)
    assert found is not None
    assert "tracking_rates" in found
    assert "ctr_pct" in found["tracking_rates"]

    # Drill-down tracking endpoint
    trk_res = client.get(f"/api/crm/campaigns/{cid}/tracking")
    assert trk_res.status_code == 200
    trk = trk_res.json()
    assert trk["summary"]["clicks"] >= 1
    assert len(trk["recipients"]) == 2
    assert any(r["clicks"] >= 1 for r in trk["recipients"])


def test_supporting_portal_endpoints_no_404():
    assert client.get("/api/crm/contacts").status_code == 200
    assert client.get("/api/crm/intelligence").status_code == 200
    assert client.get("/api/crm/smart-playbooks").status_code == 200
    assert client.get("/api/seo/public").status_code == 200
    assert client.get("/api/cms/bulk/lookup?keys=hero_title").status_code == 200
