"""Accounts on SQLite. Set TEST_DATABASE_URL to an empty Postgres database to run every test on that as well."""
import os

import pytest
from fastapi.testclient import TestClient

from backend import accounts, main, store

OURS = {"X-BizRadar": "1"}
ASHA = {"name": "Asha", "email": "Asha@Example.com", "password": "correct horse"}


POSTGRES = os.getenv("TEST_DATABASE_URL", "")


@pytest.fixture(autouse=True, params=["sqlite", "postgres"] if POSTGRES else ["sqlite"])
def fresh(request, tmp_path, monkeypatch):
    monkeypatch.setattr(store, "DATABASE", tmp_path / "test.db")
    monkeypatch.setattr(store, "URL", POSTGRES if request.param == "postgres" else "")
    with store.database() as db:
        db.execute("DELETE FROM users")
    for limit in (accounts.per_person, accounts.per_address, accounts.new_accounts):
        limit.tries.clear()


def browser(**kwargs):
    return TestClient(main.app, headers=OURS, **kwargs)


def test_sign_up_log_out_and_back_in():
    web = browser()
    assert web.get("/api/me").json() == {"user": None}
    reply = web.post("/api/signup", json=ASHA)
    assert reply.json()["user"] == {"name": "Asha", "email": "asha@example.com", "guest": False}
    assert reply.headers["cache-control"] == "no-store"
    cookie = reply.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie
    web.post("/api/logout")
    assert web.get("/api/me").json() == {"user": None}
    assert web.post("/api/login", json={"email": " ASHA@example.com", "password": "correct horse"}).status_code == 200
    assert web.get("/api/me").json()["user"]["name"] == "Asha"


def test_cookie_is_only_for_https_when_the_visitor_uses_https():
    assert "secure" in browser(base_url="https://bizradar.test").post("/api/signup", json=ASHA).headers["set-cookie"].lower()


def rows(table):
    with store.database() as db:
        return [dict(row) for row in db.execute(f"SELECT * FROM {table}").fetchall()]


def test_cookie_is_only_for_https_behind_a_host_that_ends_https():
    reply = browser().post("/api/signup", json=ASHA, headers={"X-Forwarded-Proto": "https"})
    assert "secure" in reply.headers["set-cookie"].lower()


def test_nothing_secret_is_stored_as_it_is():
    web = browser()
    web.post("/api/signup", json=ASHA)
    stored = str(rows("users")) + str(rows("sessions"))
    assert "correct horse" not in stored and web.cookies[accounts.COOKIE] not in stored


def test_wrong_password_and_unknown_email_get_the_same_answer():
    browser().post("/api/signup", json=ASHA)
    a = browser().post("/api/login", json={"email": "asha@example.com", "password": "wrong"})
    b = browser().post("/api/login", json={"email": "nobody@example.com", "password": "wrong"})
    assert a.status_code == b.status_code == 401 and a.json() == b.json()


def test_guessing_is_stopped():
    browser().post("/api/signup", json=ASHA)
    guesses = [browser().post("/api/login", json={"email": "asha@example.com", "password": f"guess {i}"}).status_code for i in range(10)]
    assert guesses == [401] * 8 + [429] * 2


@pytest.mark.parametrize("change", [{"email": "asha"}, {"password": "short"}, {"name": "  "}])
def test_bad_sign_ups_are_explained(change):
    reply = browser().post("/api/signup", json={**ASHA, **change})
    assert reply.status_code == 422 and isinstance(reply.json()["detail"], str)


def test_an_email_has_one_account():
    browser().post("/api/signup", json=ASHA)
    assert browser().post("/api/signup", json=ASHA).status_code == 409


def test_requests_from_other_websites_are_refused():
    assert TestClient(main.app).post("/api/guest").status_code == 403


def test_spots_belong_to_one_person():
    asha, ravi = browser(), browser()
    asha.post("/api/signup", json=ASHA)
    ravi.post("/api/signup", json={**ASHA, "email": "ravi@example.com"})
    spot = asha.post("/api/spots", json={"name": "Market", "plan": {"rent": 18000}}).json()
    assert ravi.get("/api/spots").json() == {"spots": []}
    assert ravi.put(f"/api/spots/{spot['id']}", json={"plan": {}}).status_code == 404
    assert ravi.delete(f"/api/spots/{spot['id']}").status_code == 404
    saved = asha.put(f"/api/spots/{spot['id']}", json={"name": "Market", "plan": {"rent": 20000}, "evidence": {"rivals": 3}}).json()
    assert saved["plan"] == {"rent": 20000} and saved["evidence"] == {"rivals": 3}
    assert asha.delete(f"/api/spots/{spot['id']}").status_code == 200
    assert asha.get("/api/spots").json() == {"spots": []}


def test_spots_need_a_login():
    assert browser().get("/api/spots").status_code == 401


def test_a_guest_keeps_the_spots_after_signing_up():
    web = browser()
    web.post("/api/guest")
    web.post("/api/spots", json={"plan": {}})
    assert web.post("/api/signup", json=ASHA).json()["user"]["guest"] is False
    assert len(web.get("/api/spots").json()["spots"]) == 1


def test_deleting_an_account_deletes_its_spots():
    web = browser()
    web.post("/api/signup", json=ASHA)
    web.post("/api/spots", json={"plan": {}})
    web.delete("/api/me")
    assert [rows(table) for table in ("users", "sessions", "spots")] == [[], [], []]


def test_a_failed_change_leaves_nothing_behind():
    browser().post("/api/signup", json=ASHA)
    guest = browser()
    guest.post("/api/guest")
    before = rows("users"), rows("sessions")
    assert guest.post("/api/signup", json=ASHA).status_code == 409
    assert (rows("users"), rows("sessions")) == before
    assert guest.get("/api/me").json()["user"]["guest"] is True


def test_times_keep_their_precision():
    web = browser()
    web.post("/api/guest")
    first, second = (web.post("/api/spots", json={"name": n, "plan": {}}).json() for n in ("one", "two"))
    assert 0 < second["created"] - first["created"] < 5
    assert [spot["name"] for spot in web.get("/api/spots").json()["spots"]] == ["two", "one"]


def test_a_spot_cannot_be_huge():
    web = browser()
    web.post("/api/guest")
    assert web.post("/api/spots", json={"plan": {"x": "y" * 10_000}}).status_code == 413
