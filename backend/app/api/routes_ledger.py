from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, Header, Query, Request, Response

from app.api.deps import check_admin_password, get_store, required_user_id, trip_context
from app.api.views import expense_view, settlement_view
from app.repositories.json_store import Store
from app.schemas.api import ExpenseIn, PurgeIn, SettlementIn
from app.services import expense_service as svc
from app.services.common import require_member

router = APIRouter(prefix="/api")


# ---------------- expenses ----------------
@router.post("/trips/{trip_id}/expenses", status_code=201)
def create_expense(trip_id: str, body: ExpenseIn, response: Response, store: Store = Depends(get_store),
                   uid: str = Depends(required_user_id), idempotency_key: Optional[str] = Header(default=None)):
    with store.write():
        trip, me = trip_context(store, trip_id, uid)
        e, created = svc.create_expense(store, trip, me, body.model_dump(), idempotency_key)
        if not created:
            response.status_code = 200
        return {"expense": expense_view(store, e), "duplicate": not created}


@router.get("/trips/{trip_id}/expenses")
def list_expenses(trip_id: str, q: Optional[str] = None, category: Optional[str] = None, member: Optional[str] = None,
                  payer: Optional[str] = None, date_from: Optional[str] = None, date_to: Optional[str] = None,
                  min_amount: Optional[int] = Query(default=None, ge=0), max_amount: Optional[int] = Query(default=None, ge=0),
                  include_deleted: bool = False, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.read():
        trip_context(store, trip_id, uid)
        items = svc.list_expenses(store, trip_id, q=q, category=category, member=member, payer=payer, date_from=date_from,
                                  date_to=date_to, min_amount=min_amount, max_amount=max_amount, include_deleted=include_deleted)
        return {"expenses": [expense_view(store, e) for e in items]}


def _expense_ctx(store: Store, expense_id: str, uid: str):
    e = svc.get_expense(store, expense_id)
    trip, me = trip_context(store, e["trip_id"], uid)  # membership is checked against the expense's own trip
    return e, trip, me


@router.get("/expenses/{expense_id}")
def get_expense(expense_id: str, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.read():
        e, _, _ = _expense_ctx(store, expense_id, uid)
        return {"expense": expense_view(store, e)}


@router.put("/expenses/{expense_id}")
def update_expense(expense_id: str, body: ExpenseIn, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.write():
        e, trip, me = _expense_ctx(store, expense_id, uid)
        svc.update_expense(store, trip, me, e, body.model_dump())
        return {"expense": expense_view(store, e)}


@router.delete("/expenses/{expense_id}")
def delete_expense(expense_id: str, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.write():
        e, trip, me = _expense_ctx(store, expense_id, uid)
        svc.delete_expense(store, trip, me, e)
        return {"expense": expense_view(store, e)}


@router.post("/expenses/{expense_id}/purge")
def purge_expense(expense_id: str, body: PurgeIn, request: Request, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    """Erase an expense from history for good. Needs the owner's ADMIN_PASSWORD."""
    with store.write():
        e, trip, _ = _expense_ctx(store, expense_id, uid)
        check_admin_password(request, body.password)
        svc.purge_expense(store, trip, e)
        return {"purged": True}


@router.post("/expenses/{expense_id}/restore")
def restore_expense(expense_id: str, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.write():
        e, trip, me = _expense_ctx(store, expense_id, uid)
        svc.restore_expense(store, trip, me, e)
        return {"expense": expense_view(store, e)}


# ---------------- settlements ----------------
@router.get("/trips/{trip_id}/settlements")
def list_settlements(trip_id: str, include_deleted: bool = False, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.read():
        trip_context(store, trip_id, uid)
        items = [s for s in store.settlements_of(trip_id) if include_deleted or not s.get("deleted_at")]
        items.sort(key=lambda s: (s["settlement_date"], s["created_at"]), reverse=True)
        return {"settlements": [settlement_view(store, s) for s in items]}


@router.post("/trips/{trip_id}/settlements", status_code=201)
def create_settlement(trip_id: str, body: SettlementIn, response: Response, store: Store = Depends(get_store),
                      uid: str = Depends(required_user_id), idempotency_key: Optional[str] = Header(default=None)):
    with store.write():
        trip, me = trip_context(store, trip_id, uid)
        s, created = svc.record_settlement(store, trip, me, body.model_dump(), idempotency_key)
        if not created:
            response.status_code = 200
        return {"settlement": settlement_view(store, s), "duplicate": not created}


def _settlement_ctx(store: Store, sid: str, uid: str):
    s = svc.get_settlement(store, sid)
    trip, me = trip_context(store, s["trip_id"], uid)
    return s, trip, me


@router.put("/settlements/{sid}")
def update_settlement(sid: str, body: SettlementIn, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.write():
        s, trip, me = _settlement_ctx(store, sid, uid)
        svc.update_settlement(store, trip, me, s, body.model_dump())
        return {"settlement": settlement_view(store, s)}


@router.post("/settlements/{sid}/purge")
def purge_settlement(sid: str, body: PurgeIn, request: Request, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.write():
        s, trip, _ = _settlement_ctx(store, sid, uid)
        check_admin_password(request, body.password)
        svc.purge_settlement(store, trip, s)
        return {"purged": True}


@router.delete("/settlements/{sid}")
def delete_settlement(sid: str, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.write():
        s, trip, me = _settlement_ctx(store, sid, uid)
        svc.delete_settlement(store, trip, me, s)
        return {"settlement": settlement_view(store, s)}
