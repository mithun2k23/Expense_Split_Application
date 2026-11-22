"""Balance model.

net(member) = paid - share + settlements_paid - settlements_received
> 0 : member should receive money.   < 0 : member owes money.
Sum over all members is always exactly 0 (integer arithmetic).
Deleted expenses / settlements (deleted_at set) are ignored.
"""
from __future__ import annotations

from typing import Iterable, Mapping


def _live(items: Iterable[Mapping]) -> list[Mapping]:
    return [i for i in items if not i.get("deleted_at")]


def calculate_member_balances(
    members: Iterable[Mapping], expenses: Iterable[Mapping], settlements: Iterable[Mapping]
) -> list[dict]:
    rows = {
        m["id"]: {
            "member_id": m["id"],
            "name": m["display_name"],
            "paid_minor": 0,
            "share_minor": 0,
            "settled_out_minor": 0,
            "settled_in_minor": 0,
            "net_balance_minor": 0,
        }
        for m in members
    }
    for e in _live(expenses):
        rows[e["paid_by_member_id"]]["paid_minor"] += e["amount_minor"]
        for s in e["splits"]:
            rows[s["member_id"]]["share_minor"] += s["amount_minor"]
    for s in _live(settlements):
        rows[s["from_member_id"]]["settled_out_minor"] += s["amount_minor"]
        rows[s["to_member_id"]]["settled_in_minor"] += s["amount_minor"]
    for r in rows.values():
        r["net_balance_minor"] = (
            r["paid_minor"] - r["share_minor"] + r["settled_out_minor"] - r["settled_in_minor"]
        )
    return list(rows.values())


def calculate_net_balances(balances: Iterable[Mapping]) -> dict[str, int]:
    return {b["member_id"]: b["net_balance_minor"] for b in balances}


def assert_zero_sum(balances: Iterable[Mapping]) -> None:
    total = sum(b["net_balance_minor"] for b in balances)
    if total != 0:  # pragma: no cover - would indicate a bug
        raise AssertionError(f"Balances do not sum to zero: {total}")
