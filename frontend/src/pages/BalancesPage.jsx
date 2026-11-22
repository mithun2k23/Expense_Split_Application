import { css } from "../css";
import { Link } from "react-router-dom";
import { useTrip } from "../hooks/useTripData";
import { BalanceCard } from "../components/Cards";
import { Card, SectionTitle } from "../components/ui";
import { describeDebt, toneStyle } from "../utils/text";
export default function BalancesPage() {
	const { trip, overview, me, fmt } = useTrip();
	const base = `/t/${trip.id}`;
	return <div className={css({ "& > :not(:last-child)": { marginBottom: "1rem" }, padding: "1rem" })}>
      <h1 className={css({ fontSize: "1.5rem", lineHeight: "1.3333", fontWeight: "700" })}>Balances</h1>
      <div className={css({ "& > :not(:last-child)": { marginBottom: "0.5rem" } })}>
        {overview.balances.map((b) => <BalanceCard key={b.member_id} member={trip.members.find((m) => m.id === b.member_id)} net={b.net_balance_minor} meId={me.id} fmt={fmt} to={`${base}/members/${b.member_id}`} />)}
      </div>
      <section>
        <SectionTitle action={<Link className={css({ fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "600", color: "#4f46e5" })} to={`${base}/settle`}>Settle up</Link>}>Who owes whom</SectionTitle>
        {overview.suggestions.length === 0 ? <p className={css({ color: "#62748e" })}>Everyone is settled 🎉</p> : <ul className={css({ "& > :not(:last-child)": { marginBottom: "0.25rem" } })}>{overview.suggestions.map((s, i) => <li key={i} className={css({ fontWeight: "500" })}>{describeDebt(s, me.id, fmt)}</li>)}</ul>}
      </section>
      <section>
        <SectionTitle>How this is calculated</SectionTitle>
        <Card sx={{ overflowX: "auto", padding: "0" }}>
          <table className={css({ width: "100%", minWidth: "0", fontSize: "0.875rem", lineHeight: "1.4286" })}>
            <thead><tr className={css({ textAlign: "left", fontSize: "0.75rem", lineHeight: "1.3333", color: "#62748e", textTransform: "uppercase" })}><th className={css({ padding: "0.625rem 0.5rem" })}>Member</th><th className={css({ padding: "0.625rem 0.5rem", textAlign: "right" })}>Paid</th><th className={css({ padding: "0.625rem 0.5rem", textAlign: "right" })}>Share</th><th className={css({ padding: "0.625rem 0.5rem", textAlign: "right" })}>Net</th></tr></thead>
            <tbody>
              {overview.balances.map((b) => <tr key={b.member_id} className={css({ borderTopStyle: "solid", borderTopWidth: "1px", borderColor: "#f1f5f9", ".dark &": { borderColor: "#1d293d" } })}>
                  <td className={css({ padding: "0.625rem 0.5rem", fontWeight: "500" })}>{b.member_id === me.id ? "You" : b.name}</td>
                  <td className={css({ padding: "0.625rem 0.5rem", textAlign: "right", fontVariantNumeric: "tabular-nums" })}>{fmt(b.paid_minor)}</td>
                  <td className={css({ padding: "0.625rem 0.5rem", textAlign: "right", fontVariantNumeric: "tabular-nums" })}>{fmt(b.share_minor)}</td>
                  <td className={css({ padding: "0.625rem 0.5rem", textAlign: "right", fontWeight: "600", fontVariantNumeric: "tabular-nums" }, toneStyle(b.net_balance_minor > 0 ? "pos" : b.net_balance_minor < 0 ? "neg" : "zero"))}>{fmt(b.net_balance_minor, { signed: true })}</td>
                </tr>)}
            </tbody>
          </table>
        </Card>
        <p className={css({ marginTop: "0.5rem", fontSize: "0.75rem", lineHeight: "1.3333", color: "#62748e" })}>Net = paid − share, adjusted by recorded payments. All nets add up to {fmt(0)}{overview.zero_sum_ok ? " ✓" : " ✗"}. Calculated by the server in whole paise.</p>
      </section>
    </div>;
}
