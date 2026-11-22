"""Suggested settlements (presentation layer; accounting balances are untouched)."""
from __future__ import annotations

from typing import Iterable, Mapping


def simplify_debts(net_balances: Mapping[str, int]) -> list[dict]:
    """Greedy largest-debtor -> largest-creditor matching. Deterministic.

    Ties are broken by member id so identical input always gives identical output.
    """
    creditors = sorted(((m, b) for m, b in net_balances.items() if b > 0), key=lambda x: (-x[1], x[0]))
    debtors = sorted(((m, -b) for m, b in net_balances.items() if b < 0), key=lambda x: (-x[1], x[0]))
    creditors = [list(c) for c in creditors]
    debtors = [list(d) for d in debtors]
    out: list[dict] = []
    while creditors and debtors:
        creditors.sort(key=lambda x: (-x[1], x[0]))
        debtors.sort(key=lambda x: (-x[1], x[0]))
        c, d = creditors[0], debtors[0]
        amt = min(c[1], d[1])
        out.append({"from_member": d[0], "to_member": c[0], "amount_minor": amt})
        c[1] -= amt
        d[1] -= amt
        if c[1] == 0:
            creditors.pop(0)
        if d[1] == 0:
            debtors.pop(0)
    return out


def raw_pairwise_debts(expenses: Iterable[Mapping], settlements: Iterable[Mapping]) -> list[dict]:
    """Direct relationships (used when 'simplify debts' is OFF).

    Each expense split makes the participant owe the payer. Opposite directions are
    netted per pair; recorded settlements reduce the debt.
    """
    pair: dict[tuple[str, str], int] = {}

    def add(debtor: str, creditor: str, amt: int) -> None:
        if debtor == creditor or amt == 0:
            return
        pair[(debtor, creditor)] = pair.get((debtor, creditor), 0) + amt

    for e in expenses:
        if e.get("deleted_at"):
            continue
        for s in e["splits"]:
            add(s["member_id"], e["paid_by_member_id"], s["amount_minor"])
    for s in settlements:
        if s.get("deleted_at"):
            continue
        add(s["to_member_id"], s["from_member_id"], s["amount_minor"])  # reverse-direction debt

    out = []
    seen: set[tuple[str, str]] = set()
    for (a, b), amt in sorted(pair.items()):
        if (a, b) in seen:
            continue
        rev = pair.get((b, a), 0)
        seen.update({(a, b), (b, a)})
        net = amt - rev
        if net > 0:
            out.append({"from_member": a, "to_member": b, "amount_minor": net})
        elif net < 0:
            out.append({"from_member": b, "to_member": a, "amount_minor": -net})
    out.sort(key=lambda t: (-t["amount_minor"], t["from_member"], t["to_member"]))
    return out


def suggested_settlements(
    net_balances: Mapping[str, int], expenses, settlements, simplify: bool = True
) -> list[dict]:
    return simplify_debts(net_balances) if simplify else raw_pairwise_debts(expenses, settlements)


def amount_owed(
    suggestions: Iterable[Mapping], from_member: str, to_member: str
) -> int:
    return sum(
        s["amount_minor"]
        for s in suggestions
        if s["from_member"] == from_member and s["to_member"] == to_member
    )
