from __future__ import annotations

from fastapi import APIRouter, Depends, Header, Request, Response
from fastapi.responses import PlainTextResponse

from app import config
from app.api.deps import check_admin_password, get_store, optional_user_id, rate_limit_join, required_user_id, trip_context
from app.repositories.json_store import Store
from app.schemas.api import (ClaimRequest, JoinRequest, MemberCreate, MemberUpdate, PurgeIn, TripCreate, TripUpdate)
from app.security import issue_token
from app.services import summary_service, trip_service
from app.services.common import AVATAR_COLORS, CATEGORIES, PAYMENT_METHODS
from app.utils.errors import AppError, NotFound

router = APIRouter(prefix="/api")


@router.get("/health")
def health():
    return {"status": "ok", "app": config.APP_NAME,
            "storage": "database" if config.DATABASE_URL else "file"}


@router.get("/config")
def public_config():
    return {"app_name": config.APP_NAME, "categories": CATEGORIES, "payment_methods": PAYMENT_METHODS,
            "colors": AVATAR_COLORS, "upi_enabled": config.UPI_ENABLED,
            "purge_enabled": bool(config.ADMIN_PASSWORD)}


# ---------------- trips ----------------
def _ensure_user(store: Store, uid: str | None, name: str) -> tuple[str, str | None]:
    """Existing device identity, or mint a fresh anonymous one. Returns (user_id, new_token|None)."""
    if uid:
        return uid, None
    u = trip_service.create_user(store, name)
    return u["id"], issue_token(u["id"])


@router.post("/trips", status_code=201)
def create_trip(body: TripCreate, store: Store = Depends(get_store), uid: str | None = Depends(optional_user_id)):
    with store.write():
        user_id, token = _ensure_user(store, uid, body.your_name)
        trip, me = trip_service.create_trip(store, user_id, body.model_dump(), body.your_name)
        return {"token": token, "trip": trip_service.trip_view(store, trip, me), "member_id": me["id"]}


@router.get("/trips")
def list_trips(store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.read():
        return {"trips": trip_service.list_user_trips(store, uid)}


@router.get("/trips/{trip_id}")
def get_trip(trip_id: str, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.read():
        trip, me = trip_context(store, trip_id, uid)
        return {"trip": trip_service.trip_view(store, trip, me), "overview": trip_service.compute_overview(store, trip)}


@router.patch("/trips/{trip_id}")
def update_trip(trip_id: str, body: TripUpdate, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.write():
        trip, me = trip_context(store, trip_id, uid)
        trip_service.update_trip(store, trip, me, body.model_dump(exclude_unset=True))
        return {"trip": trip_service.trip_view(store, trip, me)}


@router.post("/trips/{trip_id}/archive")
def archive_trip(trip_id: str, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.write():
        trip, me = trip_context(store, trip_id, uid)
        trip_service.set_archived(store, trip, me, True)
        return {"trip": trip_service.trip_view(store, trip, me)}


@router.post("/trips/{trip_id}/unarchive")
def unarchive_trip(trip_id: str, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.write():
        trip, me = trip_context(store, trip_id, uid)
        trip_service.set_archived(store, trip, me, False)
        return {"trip": trip_service.trip_view(store, trip, me)}


@router.delete("/trips/{trip_id}", status_code=204)
def delete_trip(trip_id: str, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    if config.ADMIN_PASSWORD:  # once the owner sets a password, trips can only be deleted through /purge
        raise AppError("PASSWORD_REQUIRED", "Deleting a trip needs the admin password.", 403)
    with store.write():
        trip, me = trip_context(store, trip_id, uid)
        trip_service.delete_trip(store, trip, me)
    return Response(status_code=204)


@router.post("/trips/{trip_id}/purge", status_code=204)
def purge_trip(trip_id: str, body: PurgeIn, request: Request, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    """Delete a whole trip. Needs the trip owner AND the server's ADMIN_PASSWORD."""
    with store.write():
        trip, me = trip_context(store, trip_id, uid)
        check_admin_password(request, body.password)
        trip_service.delete_trip(store, trip, me)
    return Response(status_code=204)


@router.post("/trips/{trip_id}/invite/regenerate")
def regenerate_invite(trip_id: str, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.write():
        trip, me = trip_context(store, trip_id, uid)
        trip_service.regenerate_invite(store, trip, me)
        return {"trip": trip_service.trip_view(store, trip, me)}


# ---------------- members ----------------
@router.post("/trips/{trip_id}/members", status_code=201)
def add_member(trip_id: str, body: MemberCreate, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    """Creator adds a friend who isn't here yet; they can later claim the slot via the invite link."""
    with store.write():
        trip, me = trip_context(store, trip_id, uid)
        trip_service.add_placeholder_member(store, trip, me, body.name)
        return {"trip": trip_service.trip_view(store, trip, me)}


@router.patch("/trips/{trip_id}/members/me")
def update_me(trip_id: str, body: MemberUpdate, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.write():
        trip, me = trip_context(store, trip_id, uid)
        trip_service.update_me(store, trip, me, body.model_dump(exclude_unset=True))
        return {"trip": trip_service.trip_view(store, trip, me)}


@router.delete("/trips/{trip_id}/members/{member_id}")
def remove_member(trip_id: str, member_id: str, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.write():
        trip, me = trip_context(store, trip_id, uid)
        trip_service.remove_member(store, trip, me, member_id)
        return {"trip": trip_service.trip_view(store, trip, me)}


@router.get("/trips/{trip_id}/members/{member_id}")
def member_detail(trip_id: str, member_id: str, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.read():
        trip, me = trip_context(store, trip_id, uid)
        if member_id not in {m["id"] for m in store.members_of(trip_id)}:
            raise NotFound("This member is no longer part of this trip.", "MEMBER_NOT_FOUND")
        return summary_service.member_detail(store, trip, member_id)


# ---------------- invites ----------------
@router.get("/join/{token}", dependencies=[Depends(rate_limit_join)])
def preview_invite(token: str, store: Store = Depends(get_store)):
    with store.read():
        trip = trip_service.find_trip_by_token(store, token)
        creator = store["members"].get(trip["created_by"])
        return {"trip_name": trip["name"], "creator": creator["display_name"] if creator else None,
                "member_count": len(store.members_of(trip["id"])),
                "members": [{"id": m["id"], "display_name": m["display_name"], "color": m["color"]} for m in store.members_of(trip["id"])],
                "trip_id": trip["id"]}


@router.post("/join/{token}", dependencies=[Depends(rate_limit_join)])
def join(token: str, body: JoinRequest, store: Store = Depends(get_store), uid: str | None = Depends(optional_user_id)):
    with store.write():
        trip = trip_service.find_trip_by_token(store, token)
        user_id, new_token = _ensure_user(store, uid, body.name)
        me, created = trip_service.join_trip(store, trip, user_id, body.name)
        return {"token": new_token, "trip_id": trip["id"], "member_id": me["id"], "already_member": not created}


@router.post("/join/{token}/claim", dependencies=[Depends(rate_limit_join)])
def claim(token: str, body: ClaimRequest, store: Store = Depends(get_store), uid: str | None = Depends(optional_user_id)):
    with store.write():
        trip = trip_service.find_trip_by_token(store, token)
        user_id, new_token = _ensure_user(store, uid, "Guest")
        me = trip_service.claim_member(store, trip, user_id, body.member_id)
        return {"token": new_token, "trip_id": trip["id"], "member_id": me["id"]}


# ---------------- read models ----------------
@router.get("/trips/{trip_id}/balances")
def balances(trip_id: str, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.read():
        trip, _ = trip_context(store, trip_id, uid)
        return trip_service.compute_overview(store, trip)


@router.get("/trips/{trip_id}/activity")
def activity(trip_id: str, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.read():
        trip, _ = trip_context(store, trip_id, uid)
        return {"activity": summary_service.activity_feed(store, trip)}


@router.get("/trips/{trip_id}/stats")
def stats(trip_id: str, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.read():
        trip, _ = trip_context(store, trip_id, uid)
        return summary_service.stats(store, trip)


@router.get("/trips/{trip_id}/summary-text", response_class=PlainTextResponse)
def summary_text(trip_id: str, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.read():
        trip, _ = trip_context(store, trip_id, uid)
        return summary_service.generate_settlement_text(store, trip)


def _filename(trip: dict, ext: str) -> str:
    safe = "".join(c if c.isalnum() else "_" for c in trip["name"]).strip("_") or "trip"
    return f"{safe}.{ext}"


@router.get("/trips/{trip_id}/export.csv")
def export_csv(trip_id: str, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.read():
        trip, _ = trip_context(store, trip_id, uid)
        body = summary_service.export_csv(store, trip)
        return Response(body.encode("utf-8"), media_type="text/csv; charset=utf-8",
                        headers={"Content-Disposition": f'attachment; filename="{_filename(trip, "csv")}"'})


@router.get("/trips/{trip_id}/export.pdf")
def export_pdf(trip_id: str, store: Store = Depends(get_store), uid: str = Depends(required_user_id)):
    with store.read():
        trip, _ = trip_context(store, trip_id, uid)
        return Response(summary_service.export_pdf(store, trip), media_type="application/pdf",
                        headers={"Content-Disposition": f'attachment; filename="{_filename(trip, "pdf")}"'})
