from __future__ import annotations

from datetime import date

from app.repositories.json_store import Store
from app.utils.errors import AppError, Forbidden, NotFound

CATEGORIES = ["Food", "Transport", "Accommodation", "Tickets", "Shopping", "Activities", "Groceries", "Drinks", "Other"]
AVATAR_COLORS = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#14b8a6", "#0ea5e9", "#6366f1", "#a855f7", "#ec4899", "#64748b"]
PAYMENT_METHODS = ["Cash", "UPI", "Bank Transfer", "Other"]


def today_iso() -> str:
    return date.today().isoformat()


def get_trip(store: Store, trip_id: str) -> dict:
    trip = store["trips"].get(trip_id)
    if not trip or trip.get("deleted_at"):
        raise NotFound("This trip doesn't exist or was deleted.", "TRIP_NOT_FOUND")
    return trip


def require_member(store: Store, trip_id: str, user_id: str | None) -> dict:
    """Authorization gate used by every trip endpoint: authenticated + member of THIS trip."""
    get_trip(store, trip_id)
    for m in store.members_of(trip_id):
        if m["user_id"] == user_id:
            return m
    raise Forbidden("You are not a member of this trip.", "NOT_A_MEMBER")


def ensure_writable(trip: dict) -> None:
    if trip["status"] == "archived":
        raise AppError("TRIP_ARCHIVED", "This trip is archived and read-only.", 409)


def is_owner(member: dict) -> bool:
    return member["role"] == "owner"


def require_owner(member: dict) -> None:
    if not is_owner(member):
        raise Forbidden("Only the trip creator can do that.", "OWNER_ONLY")


def member_name(store: Store, member_id: str | None) -> str:
    m = store["members"].get(member_id) if member_id else None
    return m["display_name"] if m else "Someone"


def active_member_ids(store: Store, trip_id: str) -> set[str]:
    return {m["id"] for m in store.members_of(trip_id)}
