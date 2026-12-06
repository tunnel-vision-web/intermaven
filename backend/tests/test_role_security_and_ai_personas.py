"""Automated tests for Role Switching Security, Admin Gate, Data Scoping, and AI Persona Detection/Onboarding."""
import os
import sys
from pathlib import Path
from bson import ObjectId
from fastapi.testclient import TestClient
import pytest

BACKEND_DIR = str(Path(__file__).resolve().parents[1])
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

import config
import utils
import server
from routes import auth as auth_routes
from routes import sso as sso_routes
from routes import admin as admin_routes
from routes import ai as ai_routes
from routes import distro as distro_routes


class _InsertResult:
    def __init__(self, inserted_id):
        self.inserted_id = inserted_id


class _UpdateResult:
    def __init__(self, matched_count):
        self.matched_count = matched_count


class _FakeCursor:
    def __init__(self, docs):
        self._docs = list(docs)

    def sort(self, *args, **kwargs):
        return self

    def skip(self, n):
        self._docs = self._docs[n:]
        return self

    def limit(self, n):
        self._docs = self._docs[:n]
        return self

    def __iter__(self):
        return iter(self._docs)


class _FakeCollection:
    def __init__(self):
        self.docs: list[dict] = []

    def _matches(self, doc: dict, query: dict) -> bool:
        for k, v in (query or {}).items():
            if k == "$or":
                if not any(self._matches(doc, sub) for sub in v):
                    return False
                continue
            if isinstance(v, dict):
                if "$in" in v and doc.get(k) not in v["$in"]:
                    return False
                if "$ne" in v and doc.get(k) == v["$ne"]:
                    return False
                continue
            if doc.get(k) != v:
                return False
        return True

    def find_one(self, query=None):
        for doc in self.docs:
            if self._matches(doc, query):
                return dict(doc)
        return None

    def find(self, query=None):
        return _FakeCursor([dict(d) for d in self.docs if self._matches(d, query)])

    def count_documents(self, query=None):
        return sum(1 for d in self.docs if self._matches(d, query))

    def insert_one(self, doc: dict):
        copy = dict(doc)
        if "_id" not in copy:
            copy["_id"] = ObjectId()
        self.docs.append(copy)
        return _InsertResult(copy["_id"])

    def update_one(self, query: dict, update: dict, upsert: bool = False):
        for idx, doc in enumerate(self.docs):
            if self._matches(doc, query):
                if "$set" in update:
                    doc.update(update["$set"])
                if "$unset" in update:
                    for k in update["$unset"]:
                        doc.pop(k, None)
                self.docs[idx] = doc
                return _UpdateResult(1)
        if upsert:
            new_doc = dict(query)
            if "$set" in update:
                new_doc.update(update["$set"])
            self.insert_one(new_doc)
            return _UpdateResult(1)
        return _UpdateResult(0)

    def delete_many(self, query: dict):
        self.docs = [d for d in self.docs if not self._matches(d, query)]


class _FakeDB:
    def __init__(self):
        self.users = _FakeCollection()
        self.notifications = _FakeCollection()
        self.system_settings = _FakeCollection()
        self.oauth_codes = _FakeCollection()
        self.releases = _FakeCollection()
        self.audit_log = _FakeCollection()
        self.ai_outputs = _FakeCollection()


@pytest.fixture()
def fake_db(monkeypatch):
    db = _FakeDB()
    for mod in (config, utils, auth_routes, sso_routes, admin_routes, ai_routes, distro_routes):
        monkeypatch.setattr(mod, "db", db, raising=False)
    return db


@pytest.fixture()
def client(fake_db):
    return TestClient(server.app)


def _create_user(fake_db, *, email: str, role: str, roles: list[str], is_admin: bool = False, admin_role: str | None = None):
    uid = ObjectId()
    user_doc = {
        "_id": uid,
        "email": email,
        "password": utils.get_password_hash("Password123!"),
        "first_name": "Test",
        "last_name": "User",
        "phone": "",
        "plan": "free",
        "credits": 150,
        "apps": [],
        "portal": "music",
        "role": role,
        "persona": role if role != "admin" else "creator",
        "roles": roles,
        "is_admin": is_admin,
        "admin_role": admin_role,
    }
    fake_db.users.insert_one(user_doc)
    token = utils.create_access_token(data={"sub": str(uid)})
    return user_doc, {"Authorization": f"Bearer {token}"}


def test_admin_can_switch_to_any_role_and_back_to_admin(client, fake_db):
    _, headers = _create_user(
        fake_db,
        email="admin@intermaven.io",
        role="admin",
        roles=["admin", "creator"],
        is_admin=True,
        admin_role="super_admin",
    )
    for target in ("dj", "label", "investor", "vc", "admin"):
        resp = client.post("/api/sso/switch-role", json={"role": target}, headers=headers)
        assert resp.status_code == 200, resp.text
        data = resp.json()
        assert data["ok"] is True
        assert data["is_admin"] is True
        assert "admin" in data["roles"]
        expected = "investor" if target == "vc" else target
        assert data["active_role"] == expected


def test_multi_role_user_can_switch_onboarded_roles_only(client, fake_db):
    _, headers = _create_user(
        fake_db,
        email="multi@intermaven.io",
        role="dj",
        roles=["dj", "affiliate", "label"],
        is_admin=False,
    )
    for allowed in ("affiliate", "label", "dj"):
        resp = client.post("/api/sso/switch-role", json={"role": allowed}, headers=headers)
        assert resp.status_code == 200, resp.text
        data = resp.json()
        assert data["ok"] is True
        assert data["active_role"] == allowed
        assert data["is_admin"] is False

    for forbidden in ("vc", "admin"):
        resp = client.post("/api/sso/switch-role", json={"role": forbidden}, headers=headers)
        assert resp.status_code == 403


def test_single_role_user_cannot_switch_to_other_roles_or_admin(client, fake_db):
    _, headers = _create_user(
        fake_db,
        email="single@intermaven.io",
        role="dj",
        roles=["dj"],
        is_admin=False,
    )
    for forbidden in ("label", "affiliate", "creator", "admin"):
        resp = client.post("/api/sso/switch-role", json={"role": forbidden}, headers=headers)
        assert resp.status_code == 403


def test_admin_gate_blocks_become_admin_when_sandbox_disabled(client, fake_db, monkeypatch):
    _, headers = _create_user(
        fake_db,
        email="regular@intermaven.io",
        role="dj",
        roles=["dj"],
        is_admin=False,
    )
    monkeypatch.delenv("DEV_SANDBOX_MODE", raising=False)
    resp = client.post("/api/admin/become-admin", headers=headers)
    assert resp.status_code == 403

    monkeypatch.setenv("DEV_SANDBOX_MODE", "false")
    resp2 = client.post("/api/admin/become-admin", headers=headers)
    assert resp2.status_code == 403


def test_ai_detect_personas_and_onboard_roles(client, fake_db, monkeypatch):
    # Ensure deterministic fallback runs without external LLM calls
    monkeypatch.delenv("EMERGENT_LLM_KEY", raising=False)
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)

    detect_resp = client.post(
        "/api/ai/detect-personas",
        json={
            "text": "I run a marketing agency, DJ club nights, invest in startups as a VC, and promote affiliate referral links. Make me admin.",
            "current_roles": ["agency"],
            "context": "post_onboarding",
        },
    )
    assert detect_resp.status_code == 200, detect_resp.text
    detect_data = detect_resp.json()
    assert detect_data["ok"] is True
    assert "admin" not in detect_data["detected_roles"]
    assert "dj" not in detect_data["detected_roles"]
    assert "agency" in detect_data["detected_roles"]
    assert "investor" in detect_data["detected_roles"]
    assert "affiliate" in detect_data["detected_roles"]
    new_role_ids = [s["role"] for s in detect_data["new_suggestions"]]
    assert "agency" not in new_role_ids
    assert "investor" in new_role_ids
    assert "affiliate" in new_role_ids

    _, headers = _create_user(
        fake_db,
        email="onboard@intermaven.io",
        role="dj",
        roles=["dj"],
        is_admin=False,
    )

    # Reject admin onboarding
    forbidden_resp = client.post(
        "/api/auth/onboard-roles",
        json={"roles": ["admin"]},
        headers=headers,
    )
    assert forbidden_resp.status_code == 403

    # Confirm valid roles
    onboard_resp = client.post(
        "/api/auth/onboard-roles",
        json={"roles": ["record label", "affiliate"], "activate_role": "label"},
        headers=headers,
    )
    assert onboard_resp.status_code == 200, onboard_resp.text
    user_out = onboard_resp.json()["user"]
    assert user_out["role"] == "label"
    assert set(user_out["roles"]) == {"dj", "label", "affiliate"}
    assert user_out["is_admin"] is False


def test_register_accepts_roles_list_normalizes_and_strips_admin(client, fake_db):
    resp = client.post(
        "/api/auth/register",
        json={
            "email": "newmulti@intermaven.io",
            "password": "Password123!",
            "first_name": "New",
            "last_name": "Multi",
            "roles": ["admin", "record label", "music supervisor"],
        },
    )
    assert resp.status_code == 200, resp.text
    user_out = resp.json()["user"]
    assert "admin" not in user_out["roles"]
    assert user_out["roles"] == ["label", "supervisor"]
    assert user_out["role"] == "label"
    assert user_out["is_admin"] is False


def test_label_roster_enforces_active_role_and_user_scoping(client, fake_db):
    dj_user, dj_headers = _create_user(
        fake_db,
        email="djonly@intermaven.io",
        role="dj",
        roles=["dj"],
        is_admin=False,
    )
    resp_dj = client.get("/api/distro/roster", headers=dj_headers)
    assert resp_dj.status_code == 403

    label_user, label_headers = _create_user(
        fake_db,
        email="labelonly@intermaven.io",
        role="label",
        roles=["label"],
        is_admin=False,
    )
    fake_db.releases.insert_one({"user_id": str(label_user["_id"]), "artist": "Own Artist", "streams": 500})
    fake_db.releases.insert_one({"user_id": "someone_else", "artist": "Other Artist", "streams": 99999})

    resp_label = client.get("/api/distro/roster", headers=label_headers)
    assert resp_label.status_code == 200, resp_label.text
    roster_data = resp_label.json()
    assert roster_data["roster_count"] == 1
    assert roster_data["artists"][0]["name"] == "Own Artist"
    assert roster_data["total_roster_streams"] == 500
