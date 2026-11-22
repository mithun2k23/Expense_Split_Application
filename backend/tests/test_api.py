import pytest

from app.services.common import CATEGORIES

BEACH = [
    ("Veg..", 72000, "Svnit", {"Svnit": 12000, "Archana": 24000, "Guru": 24000, "Mithun": 12000, "Guruvidhya": 0}),
    ("Nv arch & Mithun", 49000, "Archana", {"Svnit": 0, "Archana": 24500, "Guru": 12250, "Mithun": 12250, "Guruvidhya": 0}),
    ("Auto to and fro beach", 19800, "Mithun", {"Svnit": 0, "Archana": 7920, "Guru": 7920, "Mithun": 3960, "Guruvidhya": 0}),
    ("Veg atho", 10000, "Mithun", {"Svnit": 1667, "Archana": 3333, "Guru": 3333, "Mithun": 1667, "Guruvidhya": 0}),
]


def body(people, desc, amount, payer, shares, split_type="exact"):
    return {"description": desc, "amount_minor": amount, "paid_by_member_id": people[payer].member_id,
            "split_type": split_type, "splits": [{"member_id": people[n].member_id, "value": v} for n, v in shares.items()],
            "category": "Food"}


def add_beach(people):
    s = people["Svnit"]
    for d, a, p, sh in BEACH:
        r = s.post(f"/api/trips/{s.trip_id}/expenses", body(people, d, a, p, sh))
        assert r.status_code == 201, r.text


def nets(actor):
    ov = actor.get(f"/api/trips/{actor.trip_id}/balances").json()
    assert ov["zero_sum_ok"] and sum(b["net_balance_minor"] for b in ov["balances"]) == 0
    return {b["name"]: b["net_balance_minor"] for b in ov["balances"]}, ov


def test_final_acceptance_scenario(make_trip):
    people, _ = make_trip()
    add_beach(people)
    s = people["Svnit"]
    n, ov = nets(s)
    assert n == {"Svnit": 58333, "Archana": -10753, "Guru": -47503, "Mithun": -77, "Guruvidhya": 0}
    assert {(t["from_name"], t["to_name"], t["amount_minor"]) for t in ov["suggestions"]} == {
        ("Archana", "Svnit", 10753), ("Guru", "Svnit", 47503), ("Mithun", "Svnit", 77)}
    assert ov["total_spent_minor"] == 150800 and not ov["everyone_settled"]
    text = s.get(f"/api/trips/{s.trip_id}/summary-text").text
    assert "Archana → Svnit: ₹107.53" in text and "Guru → Svnit: ₹475.03" in text and "Mithun → Svnit: ₹0.77" in text
    for t in ov["suggestions"]:
        r = people[t["from_name"]].post(f"/api/trips/{s.trip_id}/settlements", {
            "from_member_id": t["from_member"], "to_member_id": t["to_member"], "amount_minor": t["amount_minor"], "payment_method": "UPI"})
        assert r.status_code == 201, r.text
    n, ov = nets(s)
    assert set(n.values()) == {0} and ov["everyone_settled"] and ov["suggestions"] == []
    assert "Everyone is settled" in s.get(f"/api/trips/{s.trip_id}/summary-text").text


def test_stats_and_exports(make_trip):
    people, _ = make_trip()
    add_beach(people)
    s = people["Svnit"]
    st = s.get(f"/api/trips/{s.trip_id}/stats").json()
    assert st["total_spent_minor"] == 150800 and st["expense_count"] == 4 and st["top_category"] == "Food"
    assert st["paid_most"]["name"] == "Svnit" and st["paid_least"]["name"] == "Guruvidhya"
    csv = s.get(f"/api/trips/{s.trip_id}/export.csv")
    assert csv.status_code == 200 and "Veg atho" in csv.text and "-475.03" in csv.text
    pdf = s.get(f"/api/trips/{s.trip_id}/export.pdf")
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")


def test_equal_split_via_api_and_remainder(make_trip):
    people, _ = make_trip(others=("B", "C"))
    a = people["Svnit"]
    r = a.post(f"/api/trips/{a.trip_id}/expenses", {
        "description": "Dinner", "amount_minor": 10000, "paid_by_member_id": a.member_id, "split_type": "equal",
        "splits": [{"member_id": p.member_id} for p in people.values()]})
    assert [s["amount_minor"] for s in r.json()["expense"]["splits"]] == [3334, 3333, 3333]


def test_split_validation_errors(make_trip):
    people, _ = make_trip(others=("B",))
    a = people["Svnit"]
    bad = body(people, "x", 10000, "Svnit", {"Svnit": 4000, "B": 5000})
    r = a.post(f"/api/trips/{a.trip_id}/expenses", bad)
    assert r.status_code == 422 and r.json()["error"] == {"code": "INVALID_SPLIT", "message": "Split amounts must add up to ₹100.00."}
    r = a.post(f"/api/trips/{a.trip_id}/expenses", {**bad, "splits": [{"member_id": a.member_id, "value": 0}], "split_type": "exact"})
    assert r.json()["error"]["code"] == "NO_PARTICIPANTS"
    r = a.post(f"/api/trips/{a.trip_id}/expenses", {**bad, "amount_minor": -5})
    assert r.status_code == 422 and r.json()["error"]["code"] == "INVALID_REQUEST"
    r = a.post(f"/api/trips/{a.trip_id}/expenses", {**bad, "paid_by_member_id": "nope"})
    assert r.status_code == 422


def test_percentage_and_shares_via_api(make_trip):
    people, _ = make_trip(others=("B", "C"))
    a = people["Svnit"]
    ids = [p.member_id for p in people.values()]
    r = a.post(f"/api/trips/{a.trip_id}/expenses", {"description": "p", "amount_minor": 10000, "paid_by_member_id": ids[0],
               "split_type": "percentage", "splits": [{"member_id": ids[0], "value": 2000}, {"member_id": ids[1], "value": 3000}, {"member_id": ids[2], "value": 5000}]})
    assert [s["amount_minor"] for s in r.json()["expense"]["splits"]] == [2000, 3000, 5000]
    r = a.post(f"/api/trips/{a.trip_id}/expenses", {"description": "s", "amount_minor": 10000, "paid_by_member_id": ids[0],
               "split_type": "shares", "splits": [{"member_id": ids[0], "value": 1}, {"member_id": ids[1], "value": 2}, {"member_id": ids[2], "value": 1}]})
    assert [s["amount_minor"] for s in r.json()["expense"]["splits"]] == [2500, 5000, 2500]


def test_edit_delete_restore_keep_zero_sum(make_trip):
    people, _ = make_trip(others=("B",))
    a = people["Svnit"]
    b = people["B"]
    mk = lambda amt: {"description": "Dinner", "amount_minor": amt, "paid_by_member_id": a.member_id, "split_type": "equal",
                      "splits": [{"member_id": a.member_id}, {"member_id": b.member_id}]}
    eid = a.post(f"/api/trips/{a.trip_id}/expenses", mk(10000)).json()["expense"]["id"]
    assert nets(a)[0]["Svnit"] == 5000
    assert b.put(f"/api/expenses/{eid}", mk(20000)).status_code == 200  # anyone can fix mistakes
    assert nets(a)[0]["Svnit"] == 10000
    assert b.delete(f"/api/expenses/{eid}").status_code == 200
    assert nets(a)[0] == {"Svnit": 0, "B": 0}
    assert a.post(f"/api/expenses/{eid}/restore").status_code == 200
    assert nets(a)[0]["Svnit"] == 10000
    texts = [x["text"] for x in a.get(f"/api/trips/{a.trip_id}/activity").json()["activity"]]
    assert any("B updated \"Dinner\"" in t and "₹100.00 → ₹200.00" in t for t in texts)
    assert any("B deleted" in t for t in texts) and any("restored" in t for t in texts)


def test_settlement_rules(make_trip):
    people, _ = make_trip(others=("B",))
    a, b = people["Svnit"], people["B"]
    a.post(f"/api/trips/{a.trip_id}/expenses", {"description": "d", "amount_minor": 20000, "paid_by_member_id": a.member_id,
           "split_type": "equal", "splits": [{"member_id": a.member_id}, {"member_id": b.member_id}]})  # B owes 100
    pay = lambda amt, **kw: b.post(f"/api/trips/{a.trip_id}/settlements", {"from_member_id": b.member_id, "to_member_id": a.member_id, "amount_minor": amt, **kw})
    r = pay(10001)
    assert r.status_code == 422 and r.json()["error"]["message"] == "This settlement exceeds the current balance."
    assert pay(10001, allow_overpay=True).status_code == 201  # explicit override
    n, _ = nets(a)
    assert n == {"Svnit": -1, "B": 1}
    # self payment / partial payment / deletion
    assert a.post(f"/api/trips/{a.trip_id}/settlements", {"from_member_id": a.member_id, "to_member_id": a.member_id, "amount_minor": 5}).status_code == 422


def test_partial_settlement_and_delete(make_trip):
    people, _ = make_trip(others=("B",))
    a, b = people["Svnit"], people["B"]
    a.post(f"/api/trips/{a.trip_id}/expenses", {"description": "d", "amount_minor": 20000, "paid_by_member_id": a.member_id,
           "split_type": "equal", "splits": [{"member_id": a.member_id}, {"member_id": b.member_id}]})
    r = b.post(f"/api/trips/{a.trip_id}/settlements", {"from_member_id": b.member_id, "to_member_id": a.member_id, "amount_minor": 4000})
    sid = r.json()["settlement"]["id"]
    assert nets(a)[0] == {"Svnit": 6000, "B": -6000}
    assert a.put(f"/api/settlements/{sid}", {"from_member_id": b.member_id, "to_member_id": a.member_id, "amount_minor": 5000}).status_code == 200
    assert nets(a)[0]["Svnit"] == 5000
    assert b.delete(f"/api/settlements/{sid}").status_code == 200
    assert nets(a)[0]["Svnit"] == 10000  # original debt returns
    assert len(a.get(f"/api/trips/{a.trip_id}/settlements").json()["settlements"]) == 0


def test_idempotency_prevents_duplicates(make_trip):
    people, _ = make_trip(others=("B",))
    a = people["Svnit"]
    payload = {"description": "d", "amount_minor": 1000, "paid_by_member_id": a.member_id, "split_type": "equal", "splits": [{"member_id": a.member_id}]}
    r1 = a.post(f"/api/trips/{a.trip_id}/expenses", payload, headers={"Idempotency-Key": "k1"})
    r2 = a.post(f"/api/trips/{a.trip_id}/expenses", payload, headers={"Idempotency-Key": "k1"})
    assert r1.status_code == 201 and r2.status_code == 200 and r2.json()["duplicate"]
    assert len(a.get(f"/api/trips/{a.trip_id}/expenses").json()["expenses"]) == 1


def test_auth_and_trip_isolation(make_trip, client):
    t1, _ = make_trip(owner_name="A1", others=("A2",), name="Trip1")
    t2, _ = make_trip(owner_name="B1", others=(), name="Trip2")
    a1, b1 = t1["A1"], t2["B1"]
    assert client.get(f"/api/trips/{a1.trip_id}").status_code == 401
    assert client.get(f"/api/trips/{a1.trip_id}", headers={"Authorization": "Bearer junk"}).status_code == 401
    assert b1.get(f"/api/trips/{a1.trip_id}").status_code == 403
    assert b1.get(f"/api/trips/{a1.trip_id}/expenses").status_code == 403
    eid = a1.post(f"/api/trips/{a1.trip_id}/expenses", {"description": "d", "amount_minor": 100, "paid_by_member_id": a1.member_id,
                  "split_type": "equal", "splits": [{"member_id": a1.member_id}]}).json()["expense"]["id"]
    assert b1.get(f"/api/expenses/{eid}").status_code == 403
    assert b1.delete(f"/api/expenses/{eid}").status_code == 403
    assert b1.get("/api/trips").json()["trips"][0]["name"] == "Trip2" and len(b1.get("/api/trips").json()["trips"]) == 1
    # cannot use another trip's members in an expense
    r = a1.post(f"/api/trips/{a1.trip_id}/expenses", {"description": "d", "amount_minor": 100, "paid_by_member_id": b1.member_id,
                "split_type": "equal", "splits": [{"member_id": a1.member_id}]})
    assert r.status_code == 422


def test_invites(make_trip, client):
    people, invite = make_trip(others=("Archana",))
    pv = client.get(f"/api/join/{invite}").json()
    assert pv["trip_name"] == "Beach Night" and pv["creator"] == "Svnit" and pv["member_count"] == 2
    assert client.get("/api/join/not-a-real-token").json()["error"]["message"] == "Invite link is invalid or expired."
    assert len(invite) >= 20
    # re-joining from the same device is idempotent
    ar = people["Archana"]
    j = client.post(f"/api/join/{invite}", json={"name": "Archana2"}, headers=ar.h).json()
    assert j["already_member"] and j["member_id"] == ar.member_id
    # regenerate invalidates old link; only owner may do it
    assert ar.post(f"/api/trips/{ar.trip_id}/invite/regenerate").status_code == 403
    new = people["Svnit"].post(f"/api/trips/{ar.trip_id}/invite/regenerate").json()["trip"]["invite_token"]
    assert new != invite and client.get(f"/api/join/{invite}").status_code == 404
    assert client.get(f"/api/join/{new}").status_code == 200


def test_claim_member_on_new_device(make_trip, client):
    people, invite = make_trip(others=("Archana",))
    r = client.post(f"/api/join/{invite}/claim", json={"member_id": people["Archana"].member_id}).json()
    new = type(people["Archana"])(client, r["token"], r["trip_id"], r["member_id"])
    assert new.get(f"/api/trips/{new.trip_id}").status_code == 200
    assert people["Archana"].get(f"/api/trips/{new.trip_id}").status_code == 403  # old device lost access


def test_permissions_and_archive(make_trip):
    people, _ = make_trip(others=("B",))
    a, b = people["Svnit"], people["B"]
    mk = {"description": "d", "amount_minor": 100, "paid_by_member_id": a.member_id, "split_type": "equal", "splits": [{"member_id": a.member_id}]}
    eid = a.post(f"/api/trips/{a.trip_id}/expenses", mk).json()["expense"]["id"]
    assert b.patch(f"/api/trips/{a.trip_id}", {"name": "x"}).status_code == 403
    assert a.patch(f"/api/trips/{a.trip_id}", {"allow_delete": False, "allow_edit": False}).status_code == 200
    assert b.delete(f"/api/expenses/{eid}").status_code == 403
    assert b.put(f"/api/expenses/{eid}", mk).status_code == 403
    assert a.put(f"/api/expenses/{eid}", mk).status_code == 200  # creator/owner still can
    assert b.delete(f"/api/trips/{a.trip_id}").status_code == 403
    assert a.post(f"/api/trips/{a.trip_id}/archive").status_code == 200
    r = a.post(f"/api/trips/{a.trip_id}/expenses", mk)
    assert r.status_code == 409 and r.json()["error"]["code"] == "TRIP_ARCHIVED"
    assert a.get(f"/api/trips/{a.trip_id}/expenses").status_code == 200  # still readable
    assert a.post(f"/api/trips/{a.trip_id}/unarchive").status_code == 200
    assert a.delete(f"/api/trips/{a.trip_id}").status_code == 204
    assert a.get(f"/api/trips/{a.trip_id}").status_code == 404


def test_simplify_toggle(make_trip):
    people, _ = make_trip(others=("B", "C"))
    a, b, c = people["Svnit"], people["B"], people["C"]
    one = lambda payer, debtor, amt: payer.post(f"/api/trips/{a.trip_id}/expenses", {"description": "d", "amount_minor": amt,
          "paid_by_member_id": payer.member_id, "split_type": "exact", "splits": [{"member_id": debtor.member_id, "value": amt}]})
    one(b, a, 5000)  # A owes B 50
    one(c, b, 5000)  # B owes C 50
    _, ov = nets(a)
    assert [(t["from_name"], t["to_name"]) for t in ov["suggestions"]] == [("Svnit", "C")]
    a.patch(f"/api/trips/{a.trip_id}", {"simplify_debts": False})
    _, ov = nets(a)
    assert {(t["from_name"], t["to_name"]) for t in ov["suggestions"]} == {("Svnit", "B"), ("B", "C")}


def test_member_removal_and_placeholder(make_trip):
    people, _ = make_trip(others=("B",))
    a, b = people["Svnit"], people["B"]
    t = a.post(f"/api/trips/{a.trip_id}/members", {"name": "Ghost"}).json()["trip"]
    ghost = next(m for m in t["members"] if m["display_name"] == "Ghost")
    assert a.delete(f"/api/trips/{a.trip_id}/members/{ghost['id']}").status_code == 200
    a.post(f"/api/trips/{a.trip_id}/expenses", {"description": "d", "amount_minor": 100, "paid_by_member_id": b.member_id, "split_type": "equal", "splits": [{"member_id": b.member_id}]})
    r = a.delete(f"/api/trips/{a.trip_id}/members/{b.member_id}")
    assert r.status_code == 409 and r.json()["error"]["code"] == "MEMBER_HAS_ACTIVITY"
    assert b.delete(f"/api/trips/{a.trip_id}/members/{a.member_id}").status_code == 403


def test_persistence_roundtrip(make_trip, store):
    from app.repositories.json_store import Store
    people, _ = make_trip(others=("B",))
    add = people["Svnit"]
    add.post(f"/api/trips/{add.trip_id}/expenses", {"description": "d", "amount_minor": 777, "paid_by_member_id": add.member_id, "split_type": "equal", "splits": [{"member_id": add.member_id}]})
    reloaded = Store(store.path)
    assert [e["amount_minor"] for e in reloaded["expenses"].values()] == [777]


def test_categories_and_member_detail(make_trip):
    people, _ = make_trip()
    add_beach(people)
    m = people["Mithun"]
    d = m.get(f"/api/trips/{m.trip_id}/members/{m.member_id}").json()
    assert d["balance"]["net_balance_minor"] == -77 and d["owes"][0]["to_name"] == "Svnit"
    assert {l["description"] for l in d["expenses"]} == {"Veg..", "Nv arch & Mithun", "Auto to and fro beach", "Veg atho"}
    assert "Food" in CATEGORIES


def test_purge_needs_admin_password(make_trip, monkeypatch, client):
    from app import config
    people, _ = make_trip(others=("B",))
    a, b = people["Svnit"], people["B"]
    mk = {"description": "Dinner", "amount_minor": 10000, "paid_by_member_id": a.member_id, "split_type": "equal",
          "splits": [{"member_id": a.member_id}, {"member_id": b.member_id}]}
    eid = a.post(f"/api/trips/{a.trip_id}/expenses", mk).json()["expense"]["id"]
    sid = b.post(f"/api/trips/{a.trip_id}/settlements", {"from_member_id": b.member_id, "to_member_id": a.member_id, "amount_minor": 1000}).json()["settlement"]["id"]

    # disabled until the owner sets ADMIN_PASSWORD
    monkeypatch.setattr(config, "ADMIN_PASSWORD", "")
    assert client.get("/api/config").json()["purge_enabled"] is False
    r = a.post(f"/api/expenses/{eid}/purge", {"password": "x"})
    assert r.status_code == 403 and r.json()["error"]["code"] == "PURGE_DISABLED"

    monkeypatch.setattr(config, "ADMIN_PASSWORD", "s3cret")
    assert client.get("/api/config").json()["purge_enabled"] is True
    r = a.post(f"/api/expenses/{eid}/purge", {"password": "wrong"})
    assert r.status_code == 403 and r.json()["error"]["code"] == "BAD_PASSWORD"
    assert a.get(f"/api/expenses/{eid}").status_code == 200  # still there

    # a non-member cannot purge even with the right password
    outsider = make_trip(owner_name="Z", others=())[0]["Z"]
    assert outsider.post(f"/api/expenses/{eid}/purge", {"password": "s3cret"}).status_code == 403

    assert a.post(f"/api/expenses/{eid}/purge", {"password": "s3cret"}).status_code == 200
    assert a.get(f"/api/expenses/{eid}").status_code == 404
    assert b.post(f"/api/settlements/{sid}/purge", {"password": "s3cret"}).status_code == 200
    # no trace left in history
    acts = a.get(f"/api/trips/{a.trip_id}/activity").json()["activity"]
    assert not any("Dinner" in x["text"] for x in acts)
    assert nets(a)[0] == {"Svnit": 0, "B": 0}


def test_purge_wrong_password_is_rate_limited(make_trip, monkeypatch):
    from app import config
    from app.api import deps
    deps._bad_pw.clear()
    monkeypatch.setattr(config, "ADMIN_PASSWORD", "s3cret")
    people, _ = make_trip(others=())
    a = people["Svnit"]
    eid = a.post(f"/api/trips/{a.trip_id}/expenses", {"description": "d", "amount_minor": 100, "paid_by_member_id": a.member_id,
                 "split_type": "equal", "splits": [{"member_id": a.member_id}]}).json()["expense"]["id"]
    codes = [a.post(f"/api/expenses/{eid}/purge", {"password": "no"}).status_code for _ in range(6)]
    assert codes == [403] * 5 + [429]
    assert a.post(f"/api/expenses/{eid}/purge", {"password": "s3cret"}).status_code == 429  # locked out even for the right one


def test_trip_delete_needs_password_when_configured(make_trip, monkeypatch):
    from app import config
    from app.api import deps
    deps._bad_pw.clear()
    people, _ = make_trip(others=("B",))
    a, b = people["Svnit"], people["B"]
    monkeypatch.setattr(config, "ADMIN_PASSWORD", "s3cret")
    r = a.delete(f"/api/trips/{a.trip_id}")  # the old route no longer works around the password
    assert r.status_code == 403 and r.json()["error"]["code"] == "PASSWORD_REQUIRED"
    assert a.post(f"/api/trips/{a.trip_id}/purge", {"password": "wrong"}).status_code == 403
    assert b.post(f"/api/trips/{a.trip_id}/purge", {"password": "s3cret"}).status_code == 403  # right password, not the owner
    assert a.get(f"/api/trips/{a.trip_id}").status_code == 200
    assert a.post(f"/api/trips/{a.trip_id}/purge", {"password": "s3cret"}).status_code == 204
    assert a.get(f"/api/trips/{a.trip_id}").status_code == 404
