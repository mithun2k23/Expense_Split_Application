from __future__ import annotations

from app.repositories.json_store import Store, new_id, now_iso
from app.services import balance_service, settlement_service
from app.services.common import (CATEGORIES, PAYMENT_METHODS, active_member_ids, ensure_writable, is_owner, today_iso)
from app.services.split_service import calculate_expense_split
from app.utils.errors import AppError, Forbidden, NotFound, SplitError


# ---------------- expenses ----------------
def _build(store: Store, trip: dict, p: dict) -> dict:
    active = active_member_ids(store, trip["id"])
    if p["paid_by_member_id"] not in active:
        raise AppError("INVALID_PAYER", "This member is no longer part of this trip.", 422)
    desc = (p.get("description") or "").strip()
    if not desc:
        raise AppError("INVALID_DESCRIPTION", "Please enter a description.", 422)
    if p.get("category") and p["category"] not in CATEGORIES:
        raise AppError("INVALID_CATEGORY", "Unknown category.", 422)
    entries = [(s["member_id"], s.get("value", 0)) for s in p["splits"]]
    if any(m not in active for m, _ in entries):
        raise AppError("INVALID_PARTICIPANT", "This member is no longer part of this trip.", 422)
    shares = calculate_expense_split(p["amount_minor"], p["split_type"], entries, trip["currency"])
    raw = dict(entries)
    splits = [{"member_id": m, "amount_minor": a,
               "percentage": raw[m] if p["split_type"] == "percentage" else None,
               "shares": raw[m] if p["split_type"] == "shares" else None} for m, a in shares.items()]
    return {"description": desc, "amount_minor": p["amount_minor"], "currency": trip["currency"],
            "paid_by_member_id": p["paid_by_member_id"], "split_type": p["split_type"],
            "category": p.get("category") or None, "expense_date": p.get("expense_date") or today_iso(),
            "splits": splits}


def create_expense(store: Store, trip: dict, actor: dict, p: dict, idem_key: str | None = None) -> tuple[dict, bool]:
    ensure_writable(trip)
    key = f"{trip['id']}:{actor['id']}:expense:{idem_key}" if idem_key else None
    if key and key in store["idempotency"]:
        existing = store["expenses"].get(store["idempotency"][key])
        if existing:
            return existing, False
    rec = _build(store, trip, p)
    e = {"id": new_id(), "trip_id": trip["id"], **rec, "created_by": actor["id"],
         "created_at": now_iso(), "updated_at": now_iso(), "deleted_at": None}
    store["expenses"][e["id"]] = e
    if key:
        store["idempotency"][key] = e["id"]
    store.log(trip["id"], actor["id"], "expense_added", "expense", e["id"],
              {"description": e["description"], "amount_minor": e["amount_minor"]})
    return e, True


def get_expense(store: Store, expense_id: str) -> dict:
    e = store["expenses"].get(expense_id)
    if not e:
        raise NotFound("Expense not found.", "EXPENSE_NOT_FOUND")
    return e


def _can_modify(trip: dict, actor: dict, creator_id: str, flag: str) -> None:
    if is_owner(actor) or actor["id"] == creator_id:
        return
    if not trip[flag]:
        raise Forbidden("The trip creator has turned this off for members.", "PERMISSION_DENIED")


def update_expense(store: Store, trip: dict, actor: dict, e: dict, p: dict) -> dict:
    ensure_writable(trip)
    _can_modify(trip, actor, e["created_by"], "allow_edit")
    if e.get("deleted_at"):
        raise AppError("EXPENSE_DELETED", "This expense was deleted. Restore it first.", 409)
    old = {"amount_minor": e["amount_minor"], "description": e["description"]}
    e.update(_build(store, trip, p))
    e["updated_at"] = now_iso()
    changes = {"description": e["description"], "amount_minor": e["amount_minor"]}
    if old["amount_minor"] != e["amount_minor"]:
        changes["old_amount_minor"] = old["amount_minor"]
    store.log(trip["id"], actor["id"], "expense_updated", "expense", e["id"], changes)
    return e


def delete_expense(store: Store, trip: dict, actor: dict, e: dict) -> dict:
    ensure_writable(trip)
    _can_modify(trip, actor, e["created_by"], "allow_delete")
    if not e.get("deleted_at"):
        e["deleted_at"] = now_iso()
        store.log(trip["id"], actor["id"], "expense_deleted", "expense", e["id"],
                  {"description": e["description"], "amount_minor": e["amount_minor"]})
    return e


def _erase_activity(store: Store, entity_id: str) -> None:
    store.data["activity"] = [a for a in store.data["activity"] if a.get("entity_id") != entity_id]


def purge_expense(store: Store, trip: dict, e: dict) -> None:
    """Remove an expense and every trace of it (activity entries too). Authorisation is done by the caller."""
    ensure_writable(trip)
    store["expenses"].pop(e["id"], None)
    _erase_activity(store, e["id"])


def purge_settlement(store: Store, trip: dict, s: dict) -> None:
    ensure_writable(trip)
    store["settlements"].pop(s["id"], None)
    _erase_activity(store, s["id"])


def restore_expense(store: Store, trip: dict, actor: dict, e: dict) -> dict:
    ensure_writable(trip)
    _can_modify(trip, actor, e["created_by"], "allow_edit")
    active = active_member_ids(store, trip["id"])
    if e.get("deleted_at"):
        if e["paid_by_member_id"] not in active or any(s["member_id"] not in active for s in e["splits"]):
            raise AppError("MEMBER_GONE", "This member is no longer part of this trip.", 409)
        e["deleted_at"] = None
        store.log(trip["id"], actor["id"], "expense_restored", "expense", e["id"],
                  {"description": e["description"], "amount_minor": e["amount_minor"]})
    return e


def list_expenses(store: Store, trip_id: str, *, q: str | None = None, category: str | None = None,
                  member: str | None = None, payer: str | None = None, date_from: str | None = None,
                  date_to: str | None = None, min_amount: int | None = None, max_amount: int | None = None,
                  include_deleted: bool = False) -> list[dict]:
    names = {m["id"]: m["display_name"].lower() for m in store.members_of(trip_id, include_removed=True)}
    out = []
    for e in store.expenses_of(trip_id):
        if e.get("deleted_at") and not include_deleted:
            continue
        if q:
            hay = " ".join([e["description"], e.get("category") or "", names.get(e["paid_by_member_id"], "")]).lower()
            if q.lower() not in hay:
                continue
        if category and e.get("category") != category:
            continue
        if payer and e["paid_by_member_id"] != payer:
            continue
        if member and member != e["paid_by_member_id"] and not any(s["member_id"] == member for s in e["splits"]):
            continue
        if date_from and e["expense_date"] < date_from:
            continue
        if date_to and e["expense_date"] > date_to:
            continue
        if min_amount is not None and e["amount_minor"] < min_amount:
            continue
        if max_amount is not None and e["amount_minor"] > max_amount:
            continue
        out.append(e)
    return sorted(out, key=lambda e: (e["expense_date"], e["created_at"]), reverse=True)


# ---------------- settlements ----------------
def _owed_between(store: Store, trip: dict, frm: str, to: str, exclude_id: str | None) -> int:
    members = store.members_of(trip["id"])
    expenses = store.expenses_of(trip["id"])
    sts = [s for s in store.settlements_of(trip["id"]) if s["id"] != exclude_id]
    nets = balance_service.calculate_net_balances(balance_service.calculate_member_balances(members, expenses, sts))
    simplified = settlement_service.amount_owed(settlement_service.simplify_debts(nets), frm, to)
    raw = settlement_service.amount_owed(settlement_service.raw_pairwise_debts(expenses, sts), frm, to)
    return max(simplified, raw)


def _validate_settlement(store: Store, trip: dict, p: dict, exclude_id: str | None) -> None:
    active = active_member_ids(store, trip["id"])
    if p["from_member_id"] == p["to_member_id"]:
        raise AppError("INVALID_SETTLEMENT", "Payer and receiver must be different people.", 422)
    if p["from_member_id"] not in active or p["to_member_id"] not in active:
        raise AppError("INVALID_MEMBER", "This member is no longer part of this trip.", 422)
    if p["amount_minor"] <= 0:
        raise AppError("INVALID_AMOUNT", "Amount must be greater than zero.", 422)
    if p.get("payment_method") and p["payment_method"] not in PAYMENT_METHODS:
        raise AppError("INVALID_METHOD", "Unknown payment method.", 422)
    if not p.get("allow_overpay") and p["amount_minor"] > _owed_between(store, trip, p["from_member_id"], p["to_member_id"], exclude_id):
        raise AppError("SETTLEMENT_EXCEEDS_BALANCE", "This settlement exceeds the current balance.", 422)


def record_settlement(store: Store, trip: dict, actor: dict, p: dict, idem_key: str | None = None) -> tuple[dict, bool]:
    ensure_writable(trip)
    key = f"{trip['id']}:{actor['id']}:settlement:{idem_key}" if idem_key else None
    if key and key in store["idempotency"]:
        existing = store["settlements"].get(store["idempotency"][key])
        if existing:
            return existing, False
    _validate_settlement(store, trip, p, None)
    s = {"id": new_id(), "trip_id": trip["id"], "from_member_id": p["from_member_id"], "to_member_id": p["to_member_id"],
         "amount_minor": p["amount_minor"], "currency": trip["currency"], "payment_method": p.get("payment_method") or "Cash",
         "note": (p.get("note") or "").strip() or None, "settlement_date": p.get("settlement_date") or today_iso(),
         "created_by": actor["id"], "created_at": now_iso(), "updated_at": now_iso(), "deleted_at": None}
    store["settlements"][s["id"]] = s
    if key:
        store["idempotency"][key] = s["id"]
    store.log(trip["id"], actor["id"], "settlement_added", "settlement", s["id"],
              {"from": s["from_member_id"], "to": s["to_member_id"], "amount_minor": s["amount_minor"]})
    return s, True


def get_settlement(store: Store, sid: str) -> dict:
    s = store["settlements"].get(sid)
    if not s:
        raise NotFound("Settlement not found.", "SETTLEMENT_NOT_FOUND")
    return s


def _can_touch_settlement(actor: dict, s: dict) -> None:
    if is_owner(actor) or actor["id"] in (s["created_by"], s["from_member_id"], s["to_member_id"]):
        return
    raise Forbidden("Only people involved in this payment can change it.", "PERMISSION_DENIED")


def update_settlement(store: Store, trip: dict, actor: dict, s: dict, p: dict) -> dict:
    ensure_writable(trip)
    _can_touch_settlement(actor, s)
    if s.get("deleted_at"):
        raise AppError("SETTLEMENT_DELETED", "This settlement was deleted.", 409)
    _validate_settlement(store, trip, p, s["id"])
    s.update({"from_member_id": p["from_member_id"], "to_member_id": p["to_member_id"], "amount_minor": p["amount_minor"],
              "payment_method": p.get("payment_method") or s["payment_method"],
              "note": (p.get("note") or "").strip() or None,
              "settlement_date": p.get("settlement_date") or s["settlement_date"], "updated_at": now_iso()})
    store.log(trip["id"], actor["id"], "settlement_updated", "settlement", s["id"],
              {"from": s["from_member_id"], "to": s["to_member_id"], "amount_minor": s["amount_minor"]})
    return s


def delete_settlement(store: Store, trip: dict, actor: dict, s: dict) -> dict:
    ensure_writable(trip)
    _can_touch_settlement(actor, s)
    if not s.get("deleted_at"):
        s["deleted_at"] = now_iso()
        store.log(trip["id"], actor["id"], "settlement_deleted", "settlement", s["id"],
                  {"from": s["from_member_id"], "to": s["to_member_id"], "amount_minor": s["amount_minor"]})
    return s
