import pytest

from app.services.balance_service import calculate_member_balances, calculate_net_balances
from app.services.settlement_service import raw_pairwise_debts, simplify_debts
from app.services.split_service import calculate_expense_split
from app.utils.errors import SplitError
from app.utils.money import format_minor, parse_amount

M = lambda *ids: [{"id": i, "display_name": i} for i in ids]


def expense(eid, amount, payer, splits, deleted=False):
    return {
        "id": eid, "amount_minor": amount, "paid_by_member_id": payer,
        "splits": [{"member_id": m, "amount_minor": a} for m, a in splits.items()],
        "deleted_at": "x" if deleted else None,
    }


def settle(f, t, amt, deleted=False):
    return {"from_member_id": f, "to_member_id": t, "amount_minor": amt, "deleted_at": "x" if deleted else None}


def nets(members, expenses=(), settlements=()):
    b = calculate_member_balances(members, expenses, settlements)
    assert sum(x["net_balance_minor"] for x in b) == 0  # zero-sum invariant
    return calculate_net_balances(b)


# ---- money ----
def test_parse_and_format():
    assert parse_amount("720") == 72000
    assert parse_amount("720.5") == 72050
    assert parse_amount("₹720.50") == 72050
    assert parse_amount("₹1,200.05") == 120005
    with pytest.raises(ValueError):
        parse_amount("abc")
    assert format_minor(72000) == "₹720.00"
    assert format_minor(12345678) == "₹1,23,456.78"
    assert format_minor(-10753) == "-₹107.53"


# ---- Test 1: equal split ----
def test_equal_split_remainder():
    s = calculate_expense_split(10000, "equal", [("a", 0), ("b", 0), ("c", 0)])
    assert list(s.values()) == [3334, 3333, 3333] and sum(s.values()) == 10000


@pytest.mark.parametrize("amount,n", [(1, 3), (7, 5), (99999, 7), (100, 6), (1, 1)])
def test_equal_never_loses_money(amount, n):
    s = calculate_expense_split(amount, "equal", [(str(i), 0) for i in range(n)])
    assert sum(s.values()) == amount and max(s.values()) - min(s.values()) <= 1


def test_deterministic():
    e = [("a", 1), ("b", 2), ("c", 4)]
    assert calculate_expense_split(1001, "shares", e) == calculate_expense_split(1001, "shares", e)


# ---- Tests 4/5: exact ----
def test_exact_valid_and_invalid():
    assert calculate_expense_split(10000, "exact", [("a", 2000), ("b", 3000), ("c", 5000)]) == {"a": 2000, "b": 3000, "c": 5000}
    with pytest.raises(SplitError, match="must add up to ₹100.00"):
        calculate_expense_split(10000, "exact", [("a", 2000), ("b", 3000), ("c", 4000)])


# ---- Tests 6/7: percentage ----
def test_percentage_valid_and_invalid():
    assert calculate_expense_split(10000, "percentage", [("a", 2000), ("b", 3000), ("c", 5000)]) == {"a": 2000, "b": 3000, "c": 5000}
    with pytest.raises(SplitError):
        calculate_expense_split(10000, "percentage", [("a", 2000), ("b", 2000), ("c", 5000)])


def test_percentage_rounding_keeps_total():
    s = calculate_expense_split(10001, "percentage", [("a", 3333), ("b", 3333), ("c", 3334)])
    assert sum(s.values()) == 10001


def test_shares():
    s = calculate_expense_split(10000, "shares", [("a", 1), ("b", 2), ("c", 1)])
    assert s == {"a": 2500, "b": 5000, "c": 2500}
    with pytest.raises(SplitError):
        calculate_expense_split(10000, "shares", [("a", 0)])


def test_validation_errors():
    with pytest.raises(SplitError):
        calculate_expense_split(0, "equal", [("a", 0)])
    with pytest.raises(SplitError):
        calculate_expense_split(100, "equal", [])
    with pytest.raises(SplitError):
        calculate_expense_split(100, "equal", [("a", 0), ("a", 0)])


# ---- Test 2: single payer ----
def test_single_payer():
    sp = calculate_expense_split(10000, "equal", [("A", 0), ("B", 0), ("C", 0)])
    n = nets(M("A", "B", "C"), [expense("e", 10000, "A", sp)])
    assert n == {"A": 6666, "B": -3333, "C": -3333}


# ---- Test 3: multiple payers ----
def test_multiple_payers():
    e1 = expense("1", 10000, "A", {"A": 5000, "B": 5000})
    e2 = expense("2", 5000, "B", {"A": 1667, "B": 1667, "C": 1666})
    n = nets(M("A", "B", "C"), [e1, e2])
    assert n["A"] == 10000 - 5000 - 1667 and n["B"] == 5000 - 5000 - 1667 and n["C"] == -1666


# ---- Tests 8/9: simplification ----
def test_simplify_basic():
    assert simplify_debts({"A": 10000, "B": -6000, "C": -4000}) == [
        {"from_member": "B", "to_member": "A", "amount_minor": 6000},
        {"from_member": "C", "to_member": "A", "amount_minor": 4000},
    ]


def test_simplify_chain():
    assert simplify_debts({"A": 10000, "B": 0, "C": -10000}) == [{"from_member": "C", "to_member": "A", "amount_minor": 10000}]


def test_simplify_spec_example_2():
    r = simplify_debts({"A": 10000, "B": 10000, "C": -15000, "D": -5000})
    assert [(t["from_member"], t["to_member"], t["amount_minor"]) for t in r] == [("C", "A", 10000), ("C", "B", 5000), ("D", "B", 5000)]


def test_simplify_balanced_and_empty():
    assert simplify_debts({"A": 0, "B": 0}) == []
    r = simplify_debts({"A": 700, "B": 300, "C": -500, "D": -500})
    assert sum(t["amount_minor"] for t in r) == 1000


def test_simplify_toggle_off_keeps_raw_relationships():
    # A owes B 50, B owes C 50  (B paid for A, C paid for B)
    e1 = expense("1", 5000, "B", {"A": 5000})
    e2 = expense("2", 5000, "C", {"B": 5000})
    assert simplify_debts(nets(M("A", "B", "C"), [e1, e2])) == [{"from_member": "A", "to_member": "C", "amount_minor": 5000}]
    raw = raw_pairwise_debts([e1, e2], [])
    assert {(t["from_member"], t["to_member"], t["amount_minor"]) for t in raw} == {("A", "B", 5000), ("B", "C", 5000)}


# ---- Test 10: partial settlement ----
def test_partial_settlement():
    ex = [expense("1", 10000, "A", {"B": 10000})]
    n = nets(M("A", "B"), ex, [settle("B", "A", 4000)])
    assert n == {"A": 6000, "B": -6000}


# ---- Tests 11/12/13: delete / edit / settlement deletion ----
def test_expense_delete_restores_balances():
    ex = expense("1", 9000, "A", {"A": 3000, "B": 3000, "C": 3000})
    before = nets(M("A", "B", "C"))
    assert nets(M("A", "B", "C"), [ex]) != before
    ex["deleted_at"] = "now"
    assert nets(M("A", "B", "C"), [ex]) == before
    ex["deleted_at"] = None  # restore
    assert nets(M("A", "B", "C"), [ex])["A"] == 6000


def test_expense_edit():
    mem = M("A", "B")
    n1 = nets(mem, [expense("1", 10000, "A", {"A": 5000, "B": 5000})])
    n2 = nets(mem, [expense("1", 20000, "A", {"A": 10000, "B": 10000})])
    assert (n1["A"], n2["A"]) == (5000, 10000)


def test_settlement_deletion_restores_debt():
    ex = [expense("1", 10000, "A", {"B": 10000})]
    st = settle("B", "A", 10000)
    assert nets(M("A", "B"), ex, [st]) == {"A": 0, "B": 0}
    st["deleted_at"] = "x"
    assert nets(M("A", "B"), ex, [st]) == {"A": 10000, "B": -10000}


# ---- Mandatory regression: Beach Night ----
MEMBERS = ["Svnit", "Archana", "Guru", "Mithun", "Guruvidhya"]


def beach_expenses():
    def e(i, amt, payer, shares):
        return expense(i, amt, payer, calculate_expense_split(amt, "exact", [(k, v) for k, v in shares.items()]))
    return [
        e("1", 72000, "Svnit", {"Svnit": 12000, "Archana": 24000, "Guru": 24000, "Mithun": 12000, "Guruvidhya": 0}),
        e("2", 49000, "Archana", {"Svnit": 0, "Archana": 24500, "Guru": 12250, "Mithun": 12250, "Guruvidhya": 0}),
        e("3", 19800, "Mithun", {"Svnit": 0, "Archana": 7920, "Guru": 7920, "Mithun": 3960, "Guruvidhya": 0}),
        e("4", 10000, "Mithun", {"Svnit": 1667, "Archana": 3333, "Guru": 3333, "Mithun": 1667, "Guruvidhya": 0}),
    ]


def test_beach_night_regression():
    mem = M(*MEMBERS)
    ex = beach_expenses()
    assert sum(e["amount_minor"] for e in ex) == 150800
    n = nets(mem, ex)
    assert n == {"Svnit": 58333, "Archana": -10753, "Guru": -47503, "Mithun": -77, "Guruvidhya": 0}
    sug = simplify_debts(n)
    assert {(t["from_member"], t["to_member"], t["amount_minor"]) for t in sug} == {
        ("Archana", "Svnit", 10753), ("Guru", "Svnit", 47503), ("Mithun", "Svnit", 77)}
    assert sum(t["amount_minor"] for t in sug) == 58333
    st = [settle(t["from_member"], t["to_member"], t["amount_minor"]) for t in sug]
    assert set(nets(mem, ex, st).values()) == {0}
