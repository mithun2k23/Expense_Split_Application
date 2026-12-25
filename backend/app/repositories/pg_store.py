"""PostgreSQL persistence (Neon, Supabase, Render Postgres...). Used when DATABASE_URL is set.

Same document as the JSON file, kept in one database row, so nothing else in the app changes.
Every write locks the row, reloads it if another server process changed it, and commits before
the user sees "saved". If the database can't be reached at startup the app refuses to start,
rather than silently starting empty.
"""
from __future__ import annotations

import json
import logging
import re
import time
from contextlib import contextmanager

import psycopg

from app.repositories.json_store import Store
from app.utils.errors import AppError

log = logging.getLogger("tripsplit")
REFRESH_SECONDS = 2


def clean_url(raw: str) -> str:
    """Accept what people actually paste, e.g. `psql 'postgresql://...'`."""
    m = re.search(r"postgres(?:ql)?://[^\s'\"]+", raw)
    if not m:
        raise RuntimeError("DATABASE_URL must be a postgresql:// connection string.")
    return m.group(0)


def _unavailable() -> AppError:
    return AppError("STORAGE_UNAVAILABLE", "Couldn't save right now. Please try again in a moment.", 503)


class PgStore(Store):
    def __init__(self, url: str):
        super().__init__(None)
        self.url = clean_url(url)
        self.conn: psycopg.Connection | None = None
        self.version: int | None = None
        self._checked = 0.0
        self._run(self._setup)

    # -- connection ----------------------------------------------------------
    def _connect(self) -> psycopg.Connection:
        # prepare_threshold=None: safe behind connection poolers (Neon/Supabase "pooled" URLs)
        return psycopg.connect(self.url, autocommit=True, prepare_threshold=None, connect_timeout=10,
                               keepalives_idle=30, tcp_user_timeout=15000)

    def _drop(self) -> None:
        if self.conn is not None:
            try:
                self.conn.close()
            except psycopg.Error:
                pass
        self.conn = None

    def _run(self, fn):
        """Run fn, reconnecting if the server closed our idle connection (free databases sleep)."""
        for attempt in range(3):
            try:
                if self.conn is None or self.conn.closed:
                    self.conn = self._connect()
                return fn()
            except psycopg.OperationalError:
                self._drop()
                if attempt == 2:
                    raise
                time.sleep(0.5 * attempt)

    def _setup(self) -> None:
        with self.conn.transaction():
            # serialise first start: two servers may boot together during a deploy
            self.conn.execute("SELECT pg_advisory_xact_lock(727274)")
            self.conn.execute("CREATE TABLE IF NOT EXISTS tripsplit_state "
                              "(id int PRIMARY KEY, version bigint NOT NULL, data text NOT NULL)")
            self.conn.execute("INSERT INTO tripsplit_state VALUES (1, 0, %s) ON CONFLICT (id) DO NOTHING",
                              (json.dumps(self.data),))
        self._sync()

    def _sync(self, lock: bool = False) -> None:
        """Load the row only if it's newer than what we have in memory."""
        row = self.conn.execute("SELECT version FROM tripsplit_state WHERE id = 1" + (" FOR UPDATE" if lock else "")).fetchone()
        if row[0] != self.version:
            version, data = self.conn.execute("SELECT version, data FROM tripsplit_state WHERE id = 1").fetchone()
            self.data, self.version = json.loads(data), version
        self._checked = time.monotonic()

    def _begin(self) -> None:
        self.conn.execute("BEGIN")
        self._sync(lock=True)

    # -- Store interface -------------------------------------------------------
    @contextmanager
    def write(self):
        with self.lock:
            try:
                self._run(self._begin)
            except psycopg.Error:
                log.exception("database unavailable")
                self._drop()
                raise _unavailable() from None
            snapshot = json.dumps(self.data)
            try:
                yield self
                self.conn.execute("UPDATE tripsplit_state SET version = version + 1, data = %s WHERE id = 1",
                                  (json.dumps(self.data),))
                self.conn.execute("COMMIT")
                self.version += 1
            except BaseException as exc:
                self.data = json.loads(snapshot)
                if isinstance(exc, psycopg.Error):
                    log.exception("database write failed")
                    self.version = None  # commit outcome unknown: reload next time
                    self._drop()
                    raise _unavailable() from None
                try:
                    self.conn.execute("ROLLBACK")
                except psycopg.Error:
                    self._drop()
                raise

    @contextmanager
    def read(self):
        with self.lock:
            if self.version is None or time.monotonic() - self._checked > REFRESH_SECONDS:
                self._refresh()
            yield self

    def _refresh(self) -> None:
        try:
            self._run(self._sync)
        except psycopg.Error:
            log.exception("database unavailable, serving last known data")
            self._drop()
            self._checked = time.monotonic()

    def has_user(self, user_id: str) -> bool:
        with self.lock:
            if user_id not in self.data["users"]:
                self._refresh()  # may have joined through another server process
            return user_id in self.data["users"]
