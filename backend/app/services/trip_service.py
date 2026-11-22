from __future__ import annotations

from datetime import datetime, timedelta, timezone

from app import config
from app.repositories.json_store import Store, new_id, now_iso
from app.security import new_invite_token
from app.services import balance_service, settlement_service
from app.services.common import (AVATAR_COLORS, ensure_writable, get_trip, is_owner, require_owner)
from app.utils.errors import AppError, Forbidden, NotFound


# ---------- users / members ----------
def create_user(store: Store, name: str) -> dict:
    u = {"id": new_id(), "name": name.strip(), "email": None, "avatar_url": None,
         "created_at": now_iso(), "updated_at": now_iso()}
    store["users"][u["id"]] = u
    return u


def _add_member(store: Store, trip: dict, user_id: str, name: str, role: str) -> dict:
    count = len(store.members_of(trip["id"], include_removed=True))
    m = {"id": new_id(), "trip_id": trip["id"], "user_id": user_id, "display_name": name.strip(),
         "color": AVATAR_COLORS[count % len(AVATAR_COLORS)], "upi_id": None,
         "joined_at": now_iso(), "role": role, "removed_at": None}
    store["members"][m["id"]] = m
    return m


def _invite_expiry() -> str | None:
    if config.INVITE_DEFAULT_DAYS > 0:
        return (datetime.now(timezone.utc) + timedelta(days=config.INVITE_DEFAULT_DAYS)).isoformat(timespec="seconds")
    return None


def create_trip(store: Store, user_id: str, data: dict, your_name: str) -> tuple[dict, dict]:
    trip_id = new_id()
    trip = {"id": trip_id, "name": data["name"].strip(), "currency": data.get("currency") or "INR",
            "start_date": data.get("start_date"), "end_date": data.get("end_date"),
            "created_by": None, "status": "active", "simplify_debts": True,
            "allow_edit": True, "allow_delete": True,
            "invite_token": new_invite_token(), "invite_expires_at": _invite_expiry(),
            "created_at": now_iso(), "updated_at": now_iso(), "deleted_at": None}
    store["trips"][trip_id] = trip
    owner = _add_member(store, trip, user_id, your_name, "owner")
    trip["created_by"] = owner["id"]
    store.log(trip_id, owner["id"], "trip_created", "trip", trip_id, {"name": trip["name"]})
    return trip, owner


def find_trip_by_token(store: Store, token: str) -> dict:
    for t in store["trips"].values():
        if t.get("deleted_at") or t["invite_token"] != token:
            continue
        exp = t.get("invite_expires_at")
        if exp and datetime.fromisoformat(exp) < datetime.now(timezone.utc):
            break
        if t["status"] == "archived":
            raise AppError("TRIP_ARCHIVED", "This trip is archived and no longer accepting members.", 409)
        return t
    raise NotFound("Invite link is invalid or expired.", "INVITE_INVALID")


def join_trip(store: Store, trip: dict, user_id: str, name: str) -> tuple[dict, bool]:
    for m in store.members_of(trip["id"]):
        if m["user_id"] == user_id:
            return m, False  # already joined on this device
    m = _add_member(store, trip, user_id, name, "member")
    store.log(trip["id"], m["id"], "member_joined", "member", m["id"], {})
    return m, True


def claim_member(store: Store, trip: dict, user_id: str, member_id: str) -> dict:
    """Take over an existing member slot (new phone / placeholder added by the creator)."""
    m = store["members"].get(member_id)
    if not m or m["trip_id"] != trip["id"] or m.get("removed_at"):
        raise NotFound("This member is no longer part of this trip.", "MEMBER_NOT_FOUND")
    for other in store.members_of(trip["id"]):
        if other["user_id"] == user_id and other["id"] != member_id:
            raise AppError("ALREADY_MEMBER", f"You've already joined as {other['display_name']}.", 409)
    m["user_id"] = user_id
    store.log(trip["id"], m["id"], "member_claimed", "member", m["id"], {})
    return m


def add_placeholder_member(store: Store, trip: dict, actor: dict, name: str) -> dict:
    ensure_writable(trip)
    require_owner(actor)
    u = create_user(store, name)
    m = _add_member(store, trip, u["id"], name, "member")
    store.log(trip["id"], actor["id"], "member_added", "member", m["id"], {"name": name})
    return m


def remove_member(store: Store, trip: dict, actor: dict, member_id: str) -> None:
    ensure_writable(trip)
    require_owner(actor)
    m = store["members"].get(member_id)
    if not m or m["trip_id"] != trip["id"] or m.get("removed_at"):
        raise NotFound("This member is no longer part of this trip.", "MEMBER_NOT_FOUND")
    if m["role"] == "owner":
        raise AppError("CANNOT_REMOVE_OWNER", "The trip creator can't be removed.", 409)
    involved = any(
        not e.get("deleted_at") and (e["paid_by_member_id"] == member_id or any(s["member_id"] == member_id for s in e["splits"]))
        for e in store.expenses_of(trip["id"])
    ) or any(not s.get("deleted_at") and member_id in (s["from_member_id"], s["to_member_id"]) for s in store.settlements_of(trip["id"]))
    if involved:
        raise AppError("MEMBER_HAS_ACTIVITY", f"{m['display_name']} is part of expenses or settlements. Delete those first.", 409)
    m["removed_at"] = now_iso()
    store.log(trip["id"], actor["id"], "member_removed", "member", member_id, {"name": m["display_name"]})


def update_me(store: Store, trip: dict, me: dict, data: dict) -> dict:
    for k in ("display_name", "upi_id", "color"):
        if data.get(k) is not None:
            me[k] = data[k].strip() if isinstance(data[k], str) else data[k]
    if me.get("upi_id") == "":
        me["upi_id"] = None
    return me


# ---------- trip settings ----------
def update_trip(store: Store, trip: dict, actor: dict, data: dict) -> dict:
    require_owner(actor)
    if trip["status"] == "archived" and set(data) - {"status"}:
        ensure_writable(trip)
    for k in ("name", "currency", "start_date", "end_date", "simplify_debts", "allow_edit", "allow_delete"):
        if k in data and data[k] is not None:
            trip[k] = data[k].strip() if isinstance(data[k], str) else data[k]
    trip["updated_at"] = now_iso()
    store.log(trip["id"], actor["id"], "trip_updated", "trip", trip["id"], {"fields": sorted(data)})
    return trip


def set_archived(store: Store, trip: dict, actor: dict, archived: bool) -> dict:
    require_owner(actor)
    trip["status"] = "archived" if archived else "active"
    trip["updated_at"] = now_iso()
    store.log(trip["id"], actor["id"], "trip_archived" if archived else "trip_unarchived", "trip", trip["id"], {})
    return trip


def regenerate_invite(store: Store, trip: dict, actor: dict) -> dict:
    ensure_writable(trip)
    require_owner(actor)
    trip["invite_token"] = new_invite_token()
    trip["invite_expires_at"] = _invite_expiry()
    return trip


def delete_trip(store: Store, trip: dict, actor: dict) -> None:
    require_owner(actor)
    tid = trip["id"]
    for coll in ("members", "expenses", "settlements"):
        for k in [k for k, v in store[coll].items() if v["trip_id"] == tid]:
            del store[coll][k]
    store.data["activity"] = [a for a in store.data["activity"] if a["trip_id"] != tid]
    del store["trips"][tid]


# ---------- read models ----------
def compute_overview(store: Store, trip: dict) -> dict:
    members = store.members_of(trip["id"])
    expenses = store.expenses_of(trip["id"])
    settlements = store.settlements_of(trip["id"])
    balances = balance_service.calculate_member_balances(members, expenses, settlements)
    balance_service.assert_zero_sum(balances)
    nets = balance_service.calculate_net_balances(balances)
    sug = settlement_service.suggested_settlements(nets, expenses, settlements, trip["simplify_debts"])
    names = {m["id"]: m["display_name"] for m in members}
    for s in sug:
        s["from_name"], s["to_name"] = names[s["from_member"]], names[s["to_member"]]
    live = [e for e in expenses if not e.get("deleted_at")]
    return {
        "balances": balances,
        "suggestions": sug,
        "simplify_debts": trip["simplify_debts"],
        "total_spent_minor": sum(e["amount_minor"] for e in live),
        "expense_count": len(live),
        "everyone_settled": all(b["net_balance_minor"] == 0 for b in balances),
        "zero_sum_ok": sum(b["net_balance_minor"] for b in balances) == 0,
        "currency": trip["currency"],
    }


def trip_view(store: Store, trip: dict, me: dict | None = None) -> dict:
    members = store.members_of(trip["id"])
    return {
        **{k: trip[k] for k in ("id", "name", "currency", "start_date", "end_date", "status", "simplify_debts",
                                "allow_edit", "allow_delete", "invite_token", "invite_expires_at", "created_at")},
        "created_by": trip["created_by"],
        "members": [{k: m[k] for k in ("id", "display_name", "color", "role", "upi_id", "joined_at")} for m in members],
        "me": me["id"] if me else None,
    }


def trip_summary(store: Store, trip: dict, me: dict) -> dict:
    ov = compute_overview(store, trip)
    mine = next(b for b in ov["balances"] if b["member_id"] == me["id"])
    return {"id": trip["id"], "name": trip["name"], "status": trip["status"], "currency": trip["currency"],
            "member_count": len(ov["balances"]), "total_spent_minor": ov["total_spent_minor"],
            "my_balance_minor": mine["net_balance_minor"], "start_date": trip["start_date"],
            "created_at": trip["created_at"]}


def list_user_trips(store: Store, user_id: str) -> list[dict]:
    out = []
    for m in store["members"].values():
        if m["user_id"] == user_id and not m.get("removed_at"):
            t = store["trips"].get(m["trip_id"])
            if t and not t.get("deleted_at"):
                out.append(trip_summary(store, t, m))
    return sorted(out, key=lambda t: t["created_at"], reverse=True)
