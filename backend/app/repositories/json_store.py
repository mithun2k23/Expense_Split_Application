"""JSON-file persistence.

Deliberately tiny: one JSON document, a process-wide lock, atomic writes
(temp file + os.replace). Services only talk to `Store`, so swapping this for
PostgreSQL/SQLAlchemy later means re-implementing this one class.

NOTE: platforms with an ephemeral disk (Vercel/Render free tiers) lose this file
on redeploy/restart/sleep. Set DATABASE_URL there to use pg_store.PgStore instead.
"""
from __future__ import annotations

import json
import os
import threading
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

COLLECTIONS = ("users", "trips", "members", "expenses", "settlements", "idempotency")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def new_id() -> str:
    return uuid.uuid4().hex[:16]


class Store:
    def __init__(self, path: Path | str | None):
        self.path = Path(path) if path else None
        self.lock = threading.RLock()
        self.data: dict = {c: {} for c in COLLECTIONS}
        self.data["activity"] = []
        if self.path and self.path.exists():
            loaded = json.loads(self.path.read_text(encoding="utf-8"))
            for k, v in loaded.items():
                self.data[k] = v

    # -- persistence -------------------------------------------------------
    def save(self) -> None:
        if not self.path:
            return
        self.path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.data, ensure_ascii=False, indent=1), encoding="utf-8")
        os.replace(tmp, self.path)

    @contextmanager
    def write(self):
        """Exclusive section; persists on success, rolls back in-memory state on error."""
        with self.lock:
            snapshot = json.dumps(self.data)
            try:
                yield self
            except BaseException:
                self.data = json.loads(snapshot)
                raise
            self.save()

    @contextmanager
    def read(self):
        with self.lock:
            yield self

    # -- helpers -------------------------------------------------------------
    def __getitem__(self, name: str):
        return self.data[name]

    def has_user(self, user_id: str) -> bool:
        return user_id in self.data["users"]

    def members_of(self, trip_id: str, include_removed: bool = False) -> list[dict]:
        ms = [m for m in self.data["members"].values() if m["trip_id"] == trip_id]
        if not include_removed:
            ms = [m for m in ms if not m.get("removed_at")]
        return sorted(ms, key=lambda m: (m["joined_at"], m["id"]))

    def expenses_of(self, trip_id: str) -> list[dict]:
        return [e for e in self.data["expenses"].values() if e["trip_id"] == trip_id]

    def settlements_of(self, trip_id: str) -> list[dict]:
        return [s for s in self.data["settlements"].values() if s["trip_id"] == trip_id]

    def log(self, trip_id: str, actor_member_id: str | None, action: str, entity_type: str,
            entity_id: str | None, metadata: dict | None = None) -> None:
        self.data["activity"].append({
            "id": new_id(), "trip_id": trip_id, "actor_member_id": actor_member_id,
            "action": action, "entity_type": entity_type, "entity_id": entity_id,
            "metadata": metadata or {}, "created_at": now_iso(),
        })
