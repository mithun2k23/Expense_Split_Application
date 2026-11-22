import { css } from "../css";
import { Link, useParams } from "react-router-dom";
import { useTrip } from "../hooks/useTripData";
import { useAsync } from "../hooks/useAsync";
import { api } from "../services/api";
import { Card, ErrorState, LoadingState, SectionTitle } from "../components/ui";
import { MemberAvatar } from "../components/MemberAvatar";
import { describeDebt, shortDate, toneStyle } from "../utils/text";
export default function MemberPage() {
	const { mid } = useParams();
	const { trip, me, fmt } = useTrip();
	const { data, error, loading, reload } = useAsync(() => api.get(`/api/trips/${trip.id}/members/${mid}`), [mid, trip.id]);
	const member = trip.members.find((m) => m.id === mid);
	if (!data || !member) return loading ? <LoadingState /> : <ErrorState error={error} onRetry={reload} />;
	const isMe = member.id === me.id;
	const net = data.balance.net_balance_minor;
	const who = isMe ? "You" : member.display_name;
	return <div className={css({ "& > :not(:last-child)": { marginBottom: "1rem" }, padding: "1rem" })}>
      <Link to={`/t/${trip.id}/balances`} className={css({ fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "600", color: "#4f46e5" })}>← Balances</Link>
      <div className={css({ display: "flex", alignItems: "center", gap: "0.75rem" })}><MemberAvatar name={member.display_name} color={member.color} size={56} /><h1 className={css({ fontSize: "1.5rem", lineHeight: "1.3333", fontWeight: "700" })}>{isMe ? `${member.display_name} (you)` : member.display_name}</h1></div>
      <Card>
        <p className={css({ fontSize: "0.75rem", lineHeight: "1.3333", fontWeight: "600", letterSpacing: "0.025em", color: "#62748e", textTransform: "uppercase" })}>Overall</p>
        <p className={css({ marginTop: "0.25rem", fontSize: "1.5rem", lineHeight: "1.3333", fontWeight: "700" }, toneStyle(net > 0 ? "pos" : net < 0 ? "neg" : "zero"))}>
          {net > 0 ? `${isMe ? "You are" : `${who} is`} owed ${fmt(net)}` : net < 0 ? `${isMe ? "You owe" : `${who} owes`} ${fmt(-net)}` : "All settled up"}
        </p>
        <p className={css({ marginTop: "0.25rem", fontSize: "0.875rem", lineHeight: "1.4286", color: "#62748e" })}>Paid {fmt(data.balance.paid_minor)} · Share {fmt(data.balance.share_minor)}</p>
      </Card>
      {(data.owes.length > 0 || data.owed_by.length > 0) && <section><SectionTitle>Breakdown</SectionTitle>
          <ul className={css({ "& > :not(:last-child)": { marginBottom: "0.25rem" }, fontWeight: "500" })}>{[...data.owes, ...data.owed_by].map((s, i) => <li key={i}>{describeDebt(s, me.id, fmt)}</li>)}</ul>
        </section>}
      <section>
        <SectionTitle>{isMe ? "Your expenses" : `${member.display_name}'s expenses`}</SectionTitle>
        <div className={css({ "& > :not(:last-child)": { marginBottom: "0.5rem" } })}>
          {data.expenses.length === 0 && <p className={css({ color: "#62748e" })}>Not part of any expense yet.</p>}
          {data.expenses.map((e) => <Link key={e.expense_id} to={`/t/${trip.id}/expenses/${e.expense_id}`} className={css({ display: "block" })}>
              <Card as="div" sx={{ padding: "0.75rem" }}>
                <div className={css({ display: "flex", justifyContent: "space-between" })}><span className={css({ fontWeight: "600" })}>{e.description}</span><span className={css({ fontSize: "0.875rem", lineHeight: "1.4286", color: "#62748e" })}>{shortDate(e.expense_date)}</span></div>
                <p className={css({ fontSize: "0.875rem", lineHeight: "1.4286", color: "#45556c", ".dark &": { color: "#cad5e2" } })}>{e.paid_minor ? `${isMe ? "You paid" : "Paid"} ${fmt(e.paid_minor)} · ` : ""}{isMe ? "Your" : "Their"} share {fmt(e.share_minor)}</p>
              </Card>
            </Link>)}
        </div>
      </section>
    </div>;
}
