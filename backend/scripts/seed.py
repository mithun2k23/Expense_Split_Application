"""Seed the Beach Night example (exact regression data) into the JSON data file.

    python -m scripts.seed            # add the trip
    python -m scripts.seed --reset    # wipe the data file first

Open the printed invite link, tap "That's me" next to a name, and you're in as that person.
"""
import sys

from app import config
from app.repositories.json_store import Store
from app.security import issue_token
from app.services import expense_service, trip_service
from app.services.split_service import calculate_expense_split  # noqa: F401  (validates data below)

NAMES = ["Svnit", "Archana", "Guru", "Mithun", "Guruvidhya"]
# (description, amount_minor, payer, exact shares in minor units). Guruvidhya participates in none.
EXPENSES = [
    ("Veg..", 72000, "Svnit", {"Svnit": 12000, "Archana": 24000, "Guru": 24000, "Mithun": 12000}, "Food"),
    ("Nv arch & Mithun", 49000, "Archana", {"Archana": 24500, "Guru": 12250, "Mithun": 12250}, "Food"),
    ("Auto to and fro beach", 19800, "Mithun", {"Archana": 7920, "Guru": 7920, "Mithun": 3960}, "Transport"),
    ("Veg atho", 10000, "Mithun", {"Svnit": 1667, "Archana": 3333, "Guru": 3333, "Mithun": 1667}, "Food"),
]


def main() -> None:
    store = Store(config.DATA_FILE)
    if "--reset" in sys.argv:
        store = Store(None)
        store.path = config.DATA_FILE
    with store.write():
        users = {n: trip_service.create_user(store, n) for n in NAMES}
        trip, owner = trip_service.create_trip(store, users["Svnit"]["id"], {"name": "Beach Night — November 2026", "currency": "INR", "start_date": "2026-11-22", "end_date": "2026-11-22"}, "Svnit")
        members = {"Svnit": owner}
        for n in NAMES[1:]:
            members[n], _ = trip_service.join_trip(store, trip, users[n]["id"], n)
        for desc, amt, payer, shares, cat in EXPENSES:
            expense_service.create_expense(store, trip, members[payer], {
                "description": desc, "amount_minor": amt, "paid_by_member_id": members[payer]["id"], "split_type": "exact",
                "splits": [{"member_id": members[n]["id"], "value": v} for n, v in shares.items()],
                "category": cat, "expense_date": "2026-11-22"})
    print(f"Seeded '{trip['name']}' into {config.DATA_FILE}")
    print(f"Invite link: {config.APP_URL}/join/{trip['invite_token']}")
    print("Open it and tap \"That's me\" next to a name to sign in as that person.")
    if config.ENVIRONMENT != "production":
        for n in NAMES:
            print(f"  dev token for {n}: {issue_token(users[n]['id'])}")


if __name__ == "__main__":
    main()
