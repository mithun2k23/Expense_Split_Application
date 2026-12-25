"""Run with TEST_DATABASE_URL=postgresql://... (a throwaway database: its data is wiped)."""
import os
import threading

import pytest

psycopg = pytest.importorskip("psycopg")
from fastapi.testclient import TestClient  # noqa: E402

from app.api import deps  # noqa: E402
from app.main import app  # noqa: E402
from app.repositories.pg_store import PgStore, clean_url  # noqa: E402
from app.utils.errors import AppError  # noqa: E402

URL = os.getenv("TEST_DATABASE_URL")
needs_db = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL not set")


def test_clean_url():
    u = "postgresql://u:p@h/db?sslmode=require&channel_binding=require"
    assert clean_url(f"psql '{u}'") == clean_url(f" {u}\n") == u
    with pytest.raises(RuntimeError):
        clean_url("hello")


@pytest.fixture()
def fresh():
    with psycopg.connect(URL, autocommit=True) as c:
        c.execute("DROP TABLE IF EXISTS tripsplit_state")
    deps._hits.clear()
    old = deps.holder.store
    deps.holder.store = PgStore(URL)
    yield TestClient(app)
    deps.holder.store = old


def auth(t):
    return {"Authorization": f"Bearer {t}"}


@needs_db
def test_25_people_survive_restart(fresh):
    j = fresh.post("/api/trips", json={"name": "Goa", "your_name": "Mithun"}).json()
    tid, inv = j["trip"]["id"], j["trip"]["invite_token"]
    tokens, errors = [j["token"]], []

    def join(i):
        fresh.get(f"/api/join/{inv}")
        r = fresh.post(f"/api/join/{inv}", json={"name": f"P{i}"})
        (tokens.append(r.json()["token"]) if r.status_code == 200 else errors.append(r.text))

    ts = [threading.Thread(target=join, args=(i,)) for i in range(24)]
    [t.start() for t in ts]
    [t.join() for t in ts]
    assert not errors
    deps.holder.store = PgStore(URL)  # server restarted, empty disk
    assert fresh.get(f"/api/join/{inv}").json()["member_count"] == 25
    for t in tokens:
        assert fresh.get(f"/api/trips/{tid}", headers=auth(t)).status_code == 200


@needs_db
def test_database_drops_idle_connection(fresh):
    with psycopg.connect(URL, autocommit=True) as c:
        c.execute("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE pid <> pg_backend_pid() AND datname = current_database()")
    assert fresh.post("/api/trips", json={"name": "A", "your_name": "M"}).status_code == 201


@needs_db
def test_two_servers_do_not_overwrite_each_other(fresh):
    a, b = PgStore(URL), PgStore(URL)
    for s, k in ((a, "x"), (b, "y"), (a, "z")):
        with s.write():
            s["users"][k] = {}
    assert set(PgStore(URL)["users"]) == {"x", "y", "z"}
    assert b.has_user("z")


@needs_db
def test_errors_roll_back(fresh):
    s = PgStore(URL)
    with pytest.raises(ValueError):
        with s.write():
            s["users"]["bad"] = {}
            raise ValueError
    assert "bad" not in s["users"]
    with pytest.raises(AppError):
        with s.write():
            s["users"]["lost"] = {}
            s.conn.close()  # connection dies mid-save: user must see an error, not "saved"
    with s.write():
        s["users"]["ok"] = {}
    assert set(PgStore(URL)["users"]) == {"ok"}
