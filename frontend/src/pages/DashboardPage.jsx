import { css } from "../css";
import { GRADIENT } from "../theme";
import { Link, useNavigate } from "react-router-dom";
import { useTrip } from "../hooks/useTripData";
import { useAsync } from "../hooks/useAsync";
import { api } from "../services/api";
import { Button, Card, EmptyState, SectionTitle } from "../components/ui";
import { ExpenseCard, SettlementCard } from "../components/Cards";
import { MemberAvatar } from "../components/MemberAvatar";
import { InviteActions } from "../components/ShareInvite";
import { describeBalance, toneStyle, tripDates, upiLink } from "../utils/text";
import { useState } from "react";
import { Modal } from "../components/ui";
import { SettleModal } from "./SettlePage";
export default function DashboardPage() {
	const { trip, overview, me, fmt, readOnly } = useTrip();
	const nav = useNavigate();
	const base = `/t/${trip.id}`;
	const { data } = useAsync(() => api.get(`/api/trips/${trip.id}/expenses`), [
		trip.id,
		overview.total_spent_minor,
		overview.expense_count
	]);
	const mine = overview.balances.find((b) => b.member_id === me.id);
	const bal = describeBalance(mine.net_balance_minor, fmt);
	const [invite, setInvite] = useState(false);
	const [pay, setPay] = useState(null);
	const recent = (data?.expenses ?? []).slice(0, 5);
	return <div className={css({ "& > :not(:last-child)": { marginBottom: "1rem" }, padding: "1rem" })}>
      <header className={css({ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "0.75rem" })}>
        <div className={css({ minWidth: "0" })}>
          <Link to="/" className={css({ fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "600", color: "#4f46e5", "@media (min-width: 64rem)": { display: "none" } })}>← My trips</Link>
          <h1 className={css({ textOverflow: "ellipsis", whiteSpace: "nowrap", overflow: "hidden", fontSize: "1.5rem", lineHeight: "1.3333", fontWeight: "700" })}>{trip.name}</h1>
          <p className={css({ fontSize: "0.875rem", lineHeight: "1.4286", color: "#62748e" })}>{[tripDates(trip.start_date, trip.end_date), `${trip.members.length} members`].filter(Boolean).join(" · ")}</p>
        </div>
        <div className={css({ display: "none", gap: "0.5rem", "@media (min-width: 40rem)": { display: "flex" } })}>
          <Button variant="secondary" onClick={() => setInvite(true)}>Invite</Button>
          {!readOnly && <Button onClick={() => nav(`${base}/expenses/new`)}>+ Expense</Button>}
        </div>
      </header>
      <div className={css({ "@media (min-width: 40rem)": { display: "none" } })}><Button variant="secondary" size="sm" onClick={() => setInvite(true)}>Invite friends</Button></div>

      <div className={css({
        position: "relative", overflow: "hidden", display: "grid", gap: "1.25rem", borderRadius: "1.5rem", backgroundImage: GRADIENT, padding: "1.5rem", color: "#fff",
        boxShadow: "0 18px 40px rgba(79, 70, 229, 0.35)",
        "&::after": { content: '""', position: "absolute", right: "-3rem", top: "-3rem", width: "11rem", height: "11rem", borderRadius: "9999px", backgroundColor: "rgba(255,255,255,0.10)" },
        "@media (min-width: 40rem)": { gridTemplateColumns: "repeat(2,minmax(0,1fr))", alignItems: "end" },
      })}>
        <div className={css({ position: "relative", zIndex: "1" })}>
          <p className={css({ fontSize: "0.75rem", lineHeight: "1.3333", fontWeight: "700", letterSpacing: "0.08em", color: "rgba(255,255,255,0.75)", textTransform: "uppercase" })}>Total spent</p>
          <p className={css({ marginTop: "0.25rem", fontSize: "2.5rem", lineHeight: "1.1", fontWeight: "800" })}>{fmt(overview.total_spent_minor, { trimZero: true })}</p>
          <p className={css({ marginTop: "0.25rem", fontSize: "0.875rem", lineHeight: "1.4286", color: "rgba(255,255,255,0.8)" })}>{overview.expense_count} {overview.expense_count === 1 ? "expense" : "expenses"}</p>
        </div>
        <div className={css({ position: "relative", zIndex: "1", borderRadius: "1rem", backgroundColor: "rgba(255,255,255,0.16)", padding: "0.875rem 1rem", backdropFilter: "blur(6px)" })}>
          <p className={css({ fontSize: "0.75rem", lineHeight: "1.3333", fontWeight: "700", letterSpacing: "0.08em", color: "rgba(255,255,255,0.75)", textTransform: "uppercase" })}>Your balance</p>
          <p className={css({ marginTop: "0.125rem", fontSize: "1.375rem", lineHeight: "1.4", fontWeight: "700", color: bal.tone === "neg" ? "#fecaca" : "#fff" })}>{bal.text}</p>
        </div>
      </div>

      <section>
        <SectionTitle action={<Link to={`${base}/settle`} className={css({ fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "600", color: "#4f46e5" })}>Settle up</Link>}>Who owes whom</SectionTitle>
        {overview.expense_count === 0 ? <Card><EmptyState emoji="🧾" title="No expenses yet." text="Add the first expense for this trip." action={!readOnly && <Button onClick={() => nav(`${base}/expenses/new`)}>+ Add expense</Button>} /></Card> : overview.everyone_settled ? <Card><EmptyState emoji="🎉" title="Everyone is settled 🎉" /></Card> : <div className={css({ "& > :not(:last-child)": { marginBottom: "0.5rem" } })}>{overview.suggestions.map((s, i) => {
		const to = trip.members.find((m) => m.id === s.to_member);
		return <SettlementCard key={i} s={s} meId={me.id} fmt={fmt} readOnly={readOnly} onPay={() => setPay(i)} upiHref={s.from_member === me.id && to?.upi_id ? upiLink(to.upi_id, to.display_name, s.amount_minor, trip.name) : null} />;
	})}</div>}
      </section>

      <section>
        <SectionTitle action={<Link to={`${base}/expenses`} className={css({ fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "600", color: "#4f46e5" })}>See all</Link>}>Recent expenses</SectionTitle>
        <div className={css({ "& > :not(:last-child)": { marginBottom: "0.5rem" } })}>{recent.map((e) => <ExpenseCard key={e.id} e={e} meId={me.id} fmt={fmt} to={`${base}/expenses/${e.id}`} />)}</div>
      </section>

      <section>
        <SectionTitle action={<Link to={`${base}/members`} className={css({ fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "600", color: "#4f46e5" })}>Members</Link>}>Members</SectionTitle>
        <div className={css({ display: "flex", flexWrap: "wrap", gap: "0.75rem" })}>{trip.members.map((m) => <Link key={m.id} to={`${base}/members/${m.id}`} className={css({ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.25rem", fontSize: "0.75rem", lineHeight: "1.3333" })}><MemberAvatar name={m.display_name} color={m.color} size={44} /><span className={css({ maxWidth: "4rem", textOverflow: "ellipsis", whiteSpace: "nowrap", overflow: "hidden" })}>{m.id === me.id ? "You" : m.display_name}</span></Link>)}
        </div>
      </section>

      {invite && <Modal title="Invite friends" onClose={() => setInvite(false)}><p className={css({ marginBottom: "0.75rem", fontSize: "0.875rem", lineHeight: "1.4286", color: "#62748e" })}>Anyone with this link can join <b>{trip.name}</b>.</p><InviteActions token={trip.invite_token} tripName={trip.name} /></Modal>}
      {pay !== null && <SettleModal suggestion={overview.suggestions[pay]} onClose={() => setPay(null)} />}
    </div>;
}
