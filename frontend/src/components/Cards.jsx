import { css } from "../css";
import { GRADIENT, GRADIENT_SOFT, SHADOW_BRAND, SHADOW_CARD_HOVER } from "../theme";
import { Link } from "react-router-dom";
import { MemberAvatar } from "./MemberAvatar";
import { Card } from "./ui";
import { describeDebt, shortDate, toneStyle } from "../utils/text";
import { formatMinor } from "../utils/money";
export function TripCard({ trip }) {
	const net = trip.my_balance_minor;
	const f = (n) => formatMinor(n, trip.currency, { trimZero: true });
	return <Link to={`/t/${trip.id}`} className={css({ display: "block" })}>
      <Card sx={{
  transitionProperty: "color,background-color,border-color,outline-color,text-decoration-color,fill,stroke,opacity,box-shadow,transform,translate,scale,rotate,filter,backdrop-filter",
  transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
  transitionDuration: "0.15s",
  "&:hover": { transform: "translateY(-2px)", boxShadow: SHADOW_CARD_HOVER, borderColor: "#c7d2fe" }
}}>
        <div className={css({ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.625rem 0.875rem" })}>
          <span aria-hidden className={css({ display: "grid", placeItems: "center", flexShrink: "0", width: "3rem", height: "3rem", borderRadius: "1rem", backgroundImage: GRADIENT, boxShadow: SHADOW_BRAND, fontSize: "1.5rem" })}>🧳</span>
          <div className={css({ minWidth: "0", flex: "1 1 9rem" })}>
            <p className={css({ textOverflow: "ellipsis", whiteSpace: "nowrap", overflow: "hidden", fontSize: "1.125rem", lineHeight: "1.5556", fontWeight: "700" })}>{trip.name}</p>
            <p className={css({ fontSize: "0.875rem", lineHeight: "1.4286", color: "#62748e" })}>{trip.member_count} members · {f(trip.total_spent_minor)} total</p>
          </div>
          <span className={css({ flexShrink: "0", marginLeft: "auto", textAlign: "right", fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "600" }, toneStyle(net > 0 ? "pos" : net < 0 ? "neg" : "zero"))}>
            {net > 0 ? `You're owed ${f(net)}` : net < 0 ? `You owe ${f(-net)}` : "Settled up"}
          </span>
        </div>
      </Card>
    </Link>;
}
export function ExpenseCard({ e, meId, fmt, to }) {
	const mine = e.splits.find((s) => s.member_id === meId)?.amount_minor ?? 0;
	const youPaid = e.paid_by_member_id === meId;
	return <Link to={to} className={css({ display: "block" }, e.deleted_at && { opacity: "0.5" })}>
      <Card as="div" sx={{
  display: "flex",
  alignItems: "center",
  gap: "0.75rem",
  transitionProperty: "color,background-color,border-color,outline-color,text-decoration-color,fill,stroke,opacity,box-shadow,transform,translate,scale,rotate,filter,backdrop-filter",
  transitionTimingFunction: "cubic-bezier(0.4, 0, 0.2, 1)",
  transitionDuration: "0.15s",
  "&:hover": { transform: "translateY(-2px)", boxShadow: SHADOW_CARD_HOVER, borderColor: "#c7d2fe" },
  padding: "0.75rem"
}}>
        <div className={css({
  display: "grid",
  width: "2.75rem",
  height: "2.75rem",
  flexShrink: "0",
  placeItems: "center",
  borderRadius: "0.75rem",
  backgroundColor: "#eef2ff",
  fontSize: "0.75rem",
  lineHeight: "1.3333",
  fontWeight: "600",
  color: "#4338ca",
  ".dark &": { backgroundColor: "#1d293d", color: "#e0e7ff" }
})}>{shortDate(e.expense_date)}</div>
        <div className={css({ minWidth: "0", flex: "1" })}>
          <p className={css({ textOverflow: "ellipsis", whiteSpace: "nowrap", overflow: "hidden", fontWeight: "600" }, e.deleted_at && { textDecorationLine: "line-through" })}>{e.description}</p>
          <p className={css({ textOverflow: "ellipsis", whiteSpace: "nowrap", overflow: "hidden", fontSize: "0.875rem", lineHeight: "1.4286", color: "#62748e" })}>{youPaid ? "You" : e.paid_by_name} paid · {e.splits.length} {e.splits.length === 1 ? "person" : "people"}{e.category ? ` · ${e.category}` : ""}</p>
        </div>
        <div className={css({ textAlign: "right" })}>
          <p className={css({ fontWeight: "700" })}>{fmt(e.amount_minor)}</p>
          <p className={css({ fontSize: "0.75rem", lineHeight: "1.3333" }, youPaid ? toneStyle("pos") : mine ? toneStyle("neg") : { color: "#90a1b9" })}>
            {youPaid ? `you lent ${fmt(e.amount_minor - mine)}` : mine ? `you owe ${fmt(mine)}` : "not involved"}
          </p>
        </div>
      </Card>
    </Link>;
}
export function BalanceCard({ member, net, meId, fmt, to }) {
	const body = <Card as="div" sx={{ display: "flex", alignItems: "center", gap: "0.75rem", padding: "0.75rem" }}>
      <MemberAvatar name={member.display_name} color={member.color} />
      <p className={css({ flex: "1", textOverflow: "ellipsis", whiteSpace: "nowrap", overflow: "hidden", fontWeight: "600" })}>{member.id === meId ? "You" : member.display_name}</p>
      <p className={css({ textAlign: "right", fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "600" }, toneStyle(net > 0 ? "pos" : net < 0 ? "neg" : "zero"))}>
        {net > 0 ? `Gets back ${fmt(net)}` : net < 0 ? `Owes ${fmt(-net)}` : "Settled up"}
      </p>
    </Card>;
	return to ? <Link to={to} className={css({ display: "block" })}>{body}</Link> : body;
}
export function SettlementCard({ s, meId, fmt, onPay, upiHref, readOnly }) {
	return <Card as="div" sx={{ padding: "0.75rem" }}>
      <p className={css({ fontSize: "1rem", lineHeight: "1.5", fontWeight: "600" })}>{describeDebt(s, meId, fmt)}</p>
      {!readOnly && <div className={css({ marginTop: "0.5rem", display: "flex", flexWrap: "wrap", gap: "0.5rem" })}>
          {onPay && <button onClick={onPay} className={css({
  minHeight: "2.5rem",
  borderRadius: "0.5rem",
  backgroundImage: GRADIENT, boxShadow: SHADOW_BRAND,
  paddingInline: "1rem",
  fontSize: "0.875rem",
  lineHeight: "1.4286",
  fontWeight: "600",
  color: "#fff",
  "&:hover": { transform: "translateY(-1px)" }
})}>Mark as paid</button>}
          {upiHref && <a href={upiHref} className={css({
  display: "inline-flex",
  minHeight: "2.5rem",
  alignItems: "center",
  borderRadius: "0.5rem",
  paddingInline: "1rem",
  fontSize: "0.875rem",
  lineHeight: "1.4286",
  fontWeight: "600",
  color: "#4f46e5",
  boxShadow: "0 0 0 1px rgba(79, 70, 229, 0.4)"
})}>Pay via UPI</a>}
        </div>}
    </Card>;
}
export function SettlementHistoryRow({ s, fmt, onEdit, onDelete, onErase }) {
	return <Card as="div" sx={{ padding: "0.75rem" }}>
      <div className={css({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" })}>
        <p className={css({ fontWeight: "600" })}>{s.from_name} → {s.to_name}</p>
        <p className={css({ fontWeight: "700" })}>{fmt(s.amount_minor)}</p>
      </div>
      <p className={css({ fontSize: "0.875rem", lineHeight: "1.4286", color: "#62748e" })}>{shortDate(s.settlement_date)} · {s.payment_method}{s.note ? ` · ${s.note}` : ""}</p>
      {(onEdit || onDelete || onErase) && <div className={css({ marginTop: "0.5rem", display: "flex", gap: "0.75rem", fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "600" })}>
          {onEdit && <button className={css({ color: "#4f46e5" })} onClick={onEdit}>Edit</button>}
          {onDelete && <button className={css({ color: "#e7000b" })} onClick={onDelete}>Delete</button>}
          {onErase && <button className={css({ marginLeft: "auto", color: "#90a1b9", fontWeight: "500", textDecorationLine: "underline" })} onClick={onErase}>Erase…</button>}
        </div>}
    </Card>;
}
