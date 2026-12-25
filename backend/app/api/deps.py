from __future__ import annotations

import hmac
import time
from collections import defaultdict, deque

from fastapi import Header, Request

from app import config
from app.repositories.json_store import Store
from app.security import verify_token
from app.services.common import require_member
from app.utils.errors import AppError, Unauthorized


def _open_store() -> Store:
    if config.DATABASE_URL:
        from app.repositories.pg_store import PgStore
        return PgStore(config.DATABASE_URL)
    return Store(config.DATA_FILE)


class _Holder:
    store: Store = _open_store()


holder = _Holder()


def get_store() -> Store:
    return holder.store


def optional_user_id(authorization: str | None = Header(default=None)) -> str | None:
    if authorization and authorization.lower().startswith("bearer "):
        uid = verify_token(authorization[7:].strip())
        if uid and holder.store.has_user(uid):
            return uid
    return None


def required_user_id(authorization: str | None = Header(default=None)) -> str:
    uid = optional_user_id(authorization)
    if not uid:
        raise Unauthorized("Your session has expired. Open the invite link again to rejoin.", "SESSION_INVALID")
    return uid


def trip_context(store: Store, trip_id: str, user_id: str) -> tuple[dict, dict]:
    member = require_member(store, trip_id, user_id)
    return store["trips"][trip_id], member


_hits: dict[str, deque] = defaultdict(deque)


_bad_pw: dict[str, deque] = defaultdict(deque)


def check_admin_password(request: Request, password: str) -> None:
    """Gate for permanent erasure. The password comes from the ADMIN_PASSWORD env var, never from the code."""
    if not config.ADMIN_PASSWORD:
        raise AppError("PURGE_DISABLED", "Permanent erase is not enabled on this server.", 403)
    ip = request.client.host if request.client else "?"
    q, now = _bad_pw[ip], time.monotonic()
    while q and now - q[0] > 300:
        q.popleft()
    if len(q) >= 5:
        raise AppError("RATE_LIMITED", "Too many wrong passwords. Try again in a few minutes.", 429)
    if not hmac.compare_digest(password.encode("utf-8"), config.ADMIN_PASSWORD.encode("utf-8")):
        q.append(now)
        raise AppError("BAD_PASSWORD", "Wrong password.", 403)
    q.clear()


def rate_limit_join(request: Request) -> None:
    """Small in-memory limiter for invite endpoints: 300 requests / minute / client.

    A whole group often shares one address (hotel Wi-Fi, hosting proxy), so keep this generous;
    invite tokens are 128-bit random and can't be guessed at this rate."""
    ip = request.client.host if request.client else "?"
    q, now = _hits[ip], time.monotonic()
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= 300:
        raise AppError("RATE_LIMITED", "Too many attempts. Please wait a minute and try again.", 429)
    q.append(now)
