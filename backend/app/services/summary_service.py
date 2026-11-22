from __future__ import annotations

import csv
import io
import re
from pathlib import Path

from app.repositories.json_store import Store
from app.services import expense_service, trip_service
from app.services.common import member_name
from app.utils.money import format_minor


# ---------- activity ----------
def _text(store: Store, a: dict, currency: str) -> str:
    who = member_name(store, a["actor_member_id"])
    md = a["metadata"]
    money = lambda v: format_minor(v, currency)
    act = a["action"]
    simple = {
        "trip_created": "created the trip.", "member_joined": "joined the trip.", "member_claimed": "rejoined from a new device.",
        "trip_archived": "archived the trip.", "trip_unarchived": "reopened the trip.", "trip_updated": "updated the trip settings.",
    }
    if act in simple:
        return f"{who} {simple[act]}"
    if act == "member_added":
        return f"{who} added {md.get('name')} to the trip."
    if act == "member_removed":
        return f"{who} removed {md.get('name')} from the trip."
    if act == "expense_added":
        return f"{who} added \"{md['description']}\" — {money(md['amount_minor'])}."
    if act == "expense_updated":
        extra = f" (amount {money(md['old_amount_minor'])} → {money(md['amount_minor'])})" if "old_amount_minor" in md else ""
        return f"{who} updated \"{md['description']}\"{extra}."
    if act == "expense_deleted":
        return f"{who} deleted \"{md['description']}\" — {money(md['amount_minor'])}."
    if act == "expense_restored":
        return f"{who} restored \"{md['description']}\"."
    if act in ("settlement_added", "settlement_updated", "settlement_deleted"):
        frm, to = member_name(store, md["from"]), member_name(store, md["to"])
        if act == "settlement_added":
            return f"{frm} paid {to} {money(md['amount_minor'])}."
        verb = "edited" if act == "settlement_updated" else "deleted"
        return f"{who} {verb} the payment {frm} → {to} ({money(md['amount_minor'])})."
    return f"{who} {act.replace('_', ' ')}."


def activity_feed(store: Store, trip: dict, limit: int = 200) -> list[dict]:
    items = [a for a in store["activity"] if a["trip_id"] == trip["id"]]
    items.sort(key=lambda a: a["created_at"], reverse=True)
    return [{**a, "text": _text(store, a, trip["currency"])} for a in items[:limit]]


# ---------- stats ----------
def stats(store: Store, trip: dict) -> dict:
    ov = trip_service.compute_overview(store, trip)
    live = [e for e in store.expenses_of(trip["id"]) if not e.get("deleted_at")]
    by_cat: dict[str, int] = {}
    for e in live:
        by_cat[e.get("category") or "Uncategorised"] = by_cat.get(e.get("category") or "Uncategorised", 0) + e["amount_minor"]
    cats = sorted(by_cat.items(), key=lambda kv: (-kv[1], kv[0]))
    paid = sorted(ov["balances"], key=lambda b: (-b["paid_minor"], b["name"]))
    return {
        "total_spent_minor": ov["total_spent_minor"], "expense_count": len(live), "member_count": len(ov["balances"]),
        "by_category": [{"category": c, "amount_minor": a} for c, a in cats],
        "top_category": cats[0][0] if cats and cats[0][0] != "Uncategorised" else (next((c for c, _ in cats if c != "Uncategorised"), None)),
        "paid_most": {"member_id": paid[0]["member_id"], "name": paid[0]["name"], "amount_minor": paid[0]["paid_minor"]} if paid and live else None,
        "paid_least": {"member_id": paid[-1]["member_id"], "name": paid[-1]["name"], "amount_minor": paid[-1]["paid_minor"]} if paid and live else None,
        "currency": trip["currency"],
    }


# ---------- personal page ----------
def member_detail(store: Store, trip: dict, member_id: str) -> dict:
    ov = trip_service.compute_overview(store, trip)
    bal = next((b for b in ov["balances"] if b["member_id"] == member_id), None)
    lines = []
    for e in expense_service.list_expenses(store, trip["id"], member=member_id):
        share = next((s["amount_minor"] for s in e["splits"] if s["member_id"] == member_id), 0)
        lines.append({"expense_id": e["id"], "description": e["description"], "expense_date": e["expense_date"],
                      "amount_minor": e["amount_minor"], "paid_minor": e["amount_minor"] if e["paid_by_member_id"] == member_id else 0,
                      "share_minor": share})
    return {"balance": bal,
            "owes": [s for s in ov["suggestions"] if s["from_member"] == member_id],
            "owed_by": [s for s in ov["suggestions"] if s["to_member"] == member_id],
            "expenses": lines, "currency": trip["currency"]}


# ---------- text summary (WhatsApp) ----------
def generate_settlement_text(store: Store, trip: dict) -> str:
    ov = trip_service.compute_overview(store, trip)
    money = lambda v: format_minor(v, trip["currency"])
    lines = [f"🏖️ {trip['name']}", "", f"Total spent: {money(ov['total_spent_minor'])}", ""]
    if ov["everyone_settled"]:
        lines.append("Everyone is settled ✅" if ov["expense_count"] else "No expenses yet.")
    else:
        lines.append("Settlement:")
        lines.append("")
        lines += [f"• {s['from_name']} → {s['to_name']}: {money(s['amount_minor'])}" for s in ov["suggestions"]]
        lines += ["", "After these payments, everyone is settled ✅"]
    return "\n".join(lines)


# ---------- CSV ----------
def export_csv(store: Store, trip: dict) -> str:
    members = store.members_of(trip["id"])
    names = {m["id"]: m["display_name"] for m in members}
    ov = trip_service.compute_overview(store, trip)
    def money(v: int) -> str:
        return f"{'-' if v < 0 else ''}{abs(v) // 100}.{abs(v) % 100:02d}"

    def safe(x):  # neutralise spreadsheet formula injection in user-entered text
        if isinstance(x, str) and x[:1] in ("=", "+", "-", "@") and not re.fullmatch(r"-?\d+\.\d{2}", x):
            return "'" + x
        return x

    buf = io.StringIO()
    _w = csv.writer(buf)

    class _SafeWriter:
        def writerow(self, row):
            _w.writerow([safe(c) for c in row])

    w = _SafeWriter()
    w.writerow([trip["name"], trip["currency"]])
    w.writerow([])
    w.writerow(["EXPENSES"])
    w.writerow(["Date", "Description", "Category", "Amount", "Paid by", "Split type"] + [f"Share: {m['display_name']}" for m in members])
    for e in sorted(expense_service.list_expenses(store, trip["id"]), key=lambda e: (e["expense_date"], e["created_at"])):
        sh = {s["member_id"]: s["amount_minor"] for s in e["splits"]}
        w.writerow([e["expense_date"], e["description"], e.get("category") or "", money(e["amount_minor"]),
                    names.get(e["paid_by_member_id"], ""), e["split_type"]] + [money(sh.get(m["id"], 0)) for m in members])
    w.writerow([])
    w.writerow(["BALANCES"])
    w.writerow(["Member", "Paid", "Share", "Net balance"])
    for b in ov["balances"]:
        w.writerow([b["name"], money(b["paid_minor"]), money(b["share_minor"]), money(b["net_balance_minor"])])
    w.writerow([])
    w.writerow(["SUGGESTED SETTLEMENTS"])
    w.writerow(["From", "To", "Amount"])
    for s in ov["suggestions"]:
        w.writerow([s["from_name"], s["to_name"], money(s["amount_minor"])])
    w.writerow([])
    w.writerow(["SETTLEMENT HISTORY"])
    w.writerow(["Date", "From", "To", "Amount", "Method", "Note"])
    for s in sorted([s for s in store.settlements_of(trip["id"]) if not s.get("deleted_at")], key=lambda s: s["settlement_date"]):
        w.writerow([s["settlement_date"], names.get(s["from_member_id"], ""), names.get(s["to_member_id"], ""),
                    money(s["amount_minor"]), s["payment_method"], s.get("note") or ""])
    return "\ufeff" + buf.getvalue()


# ---------- PDF ----------
_FONT_CANDIDATES = ["/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "C:/Windows/Fonts/arial.ttf",
                    "C:/Windows/Fonts/segoeui.ttf", "/Library/Fonts/Arial Unicode.ttf", "/System/Library/Fonts/Supplemental/Arial.ttf"]


def export_pdf(store: Store, trip: dict) -> bytes:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
    from xml.sax.saxutils import escape

    font, rupee = "Helvetica", False
    for p in _FONT_CANDIDATES:
        if Path(p).exists():
            try:
                pdfmetrics.registerFont(TTFont("TSFont", p))
                font, rupee = "TSFont", True
                break
            except Exception:
                continue
    cur = trip["currency"]

    def money(v: int) -> str:
        s = format_minor(v, cur)
        return s if rupee else s.replace("₹", "Rs ")

    names = {m["id"]: m["display_name"] for m in store.members_of(trip["id"], include_removed=True)}
    ov = trip_service.compute_overview(store, trip)
    ss = getSampleStyleSheet()
    base = ParagraphStyle("b", parent=ss["Normal"], fontName=font, fontSize=10)
    h1 = ParagraphStyle("h1", parent=base, fontSize=20, spaceAfter=6)
    h2 = ParagraphStyle("h2", parent=base, fontSize=13, spaceBefore=14, spaceAfter=6)
    P = lambda t, st=base: Paragraph(escape(str(t)), st)

    def table(rows, widths=None):
        t = Table(rows, colWidths=widths, repeatRows=1)
        t.setStyle(TableStyle([("FONTNAME", (0, 0), (-1, -1), font), ("FONTSIZE", (0, 0), (-1, -1), 9),
                               ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#e2e8f0")),
                               ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#94a3b8")),
                               ("ALIGN", (-1, 0), (-1, -1), "RIGHT")]))
        return t

    out = io.BytesIO()
    doc = SimpleDocTemplate(out, pagesize=A4, title=trip["name"], leftMargin=36, rightMargin=36, topMargin=36, bottomMargin=36)
    el = [P(trip["name"], h1), P(f"Members: {', '.join(names[m['id']] for m in store.members_of(trip['id']))}"),
          P(f"Total expenses: {money(ov['total_spent_minor'])} ({ov['expense_count']} expenses)"),
          P("Expenses", h2)]
    ex = sorted(expense_service.list_expenses(store, trip["id"]), key=lambda e: (e["expense_date"], e["created_at"]))
    el.append(table([["Date", "Description", "Paid by", "Amount"]] + [[e["expense_date"], P(e["description"]), names.get(e["paid_by_member_id"], ""), money(e["amount_minor"])] for e in ex] or [["-"] * 4],
                    [70, 250, 120, 90]))
    el += [P("Final balances", h2), table([["Member", "Paid", "Share", "Net"]] + [[b["name"], money(b["paid_minor"]), money(b["share_minor"]), money(b["net_balance_minor"])] for b in ov["balances"]], [190, 110, 110, 110])]
    el.append(P("Suggested settlements", h2))
    el.append(table([["From", "To", "Amount"]] + ([[s["from_name"], s["to_name"], money(s["amount_minor"])] for s in ov["suggestions"]] or [["Everyone is settled", "", ""]]), [190, 190, 140]))
    sts = [s for s in store.settlements_of(trip["id"]) if not s.get("deleted_at")]
    el.append(P("Settlement history", h2))
    el.append(table([["Date", "From", "To", "Method", "Amount"]] + ([[s["settlement_date"], names.get(s["from_member_id"], ""), names.get(s["to_member_id"], ""), s["payment_method"], money(s["amount_minor"])] for s in sts] or [["-"] * 5]), [80, 120, 120, 90, 110]))
    doc.build(el)
    return out.getvalue()
