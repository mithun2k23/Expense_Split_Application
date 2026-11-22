from app.repositories.json_store import Store
from app.services.common import member_name


def expense_view(store: Store, e: dict) -> dict:
    return {**e, "paid_by_name": member_name(store, e["paid_by_member_id"]),
            "created_by_name": member_name(store, e["created_by"]),
            "splits": [{**s, "name": member_name(store, s["member_id"])} for s in e["splits"]]}


def settlement_view(store: Store, s: dict) -> dict:
    return {**s, "from_name": member_name(store, s["from_member_id"]), "to_name": member_name(store, s["to_member_id"])}
