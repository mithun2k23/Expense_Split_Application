import { css } from "../css";
import { useTrip } from "../hooks/useTripData";
import { useAsync } from "../hooks/useAsync";
import { api } from "../services/api";
import { Card, ErrorState, LoadingState, SectionTitle } from "../components/ui";
export default function StatsPage() {
	const { trip, overview, fmt, me } = useTrip();
	const { data, error, loading, reload } = useAsync(() => api.get(`/api/trips/${trip.id}/stats`), [
		trip.id,
		overview.total_spent_minor,
		overview.expense_count
	]);
	if (!data) return loading ? <LoadingState /> : <ErrorState error={error} onRetry={reload} />;
	const max = Math.max(1, ...data.by_category.map((c) => c.amount_minor));
	const tile = (label, value) => <Card as="div"><p className={css({ fontSize: "0.75rem", lineHeight: "1.3333", fontWeight: "600", letterSpacing: "0.025em", color: "#62748e", textTransform: "uppercase" })}>{label}</p><p className={css({ marginTop: "0.25rem", fontSize: "1.25rem", lineHeight: "1.4", fontWeight: "700" })}>{value}</p></Card>;
	return <div className={css({ "& > :not(:last-child)": { marginBottom: "1rem" }, padding: "1rem" })}>
      <h1 className={css({ fontSize: "1.5rem", lineHeight: "1.3333", fontWeight: "700" })}>Statistics</h1>
      <div className={css({ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "0.75rem" })}>
        {tile("Total trip expenses", fmt(data.total_spent_minor, { trimZero: true }))}
        {tile("Expenses", String(data.expense_count))}
        {tile("Members", String(data.member_count))}
        {tile("Most spent category", data.top_category ?? "—")}
        {tile("Paid the most", data.paid_most ? `${data.paid_most.name} · ${fmt(data.paid_most.amount_minor, { trimZero: true })}` : "—")}
        {tile("Paid the least", data.paid_least ? `${data.paid_least.name} · ${fmt(data.paid_least.amount_minor, { trimZero: true })}` : "—")}
      </div>
      <section>
        <SectionTitle>Expenses by category</SectionTitle>
        {data.by_category.length === 0 ? <p className={css({ color: "#62748e" })}>No expenses yet.</p> : <Card sx={{ "& > :not(:last-child)": { marginBottom: "0.75rem" } }}>
            {data.by_category.map((c) => <div key={c.category}>
                <div className={css({ marginBottom: "0.25rem", display: "flex", justifyContent: "space-between", fontSize: "0.875rem", lineHeight: "1.4286" })}><span className={css({ fontWeight: "500" })}>{c.category}</span><span className={css({ fontVariantNumeric: "tabular-nums" })}>{fmt(c.amount_minor)}</span></div>
                <div className={css({ height: "0.75rem", borderRadius: "9999px", backgroundColor: "#f1f5f9", ".dark &": { backgroundColor: "#1d293d" } })} role="img" aria-label={`${c.category} ${fmt(c.amount_minor)}`}><div className={css({ height: "0.75rem", borderRadius: "9999px", backgroundColor: "#6366f1" })} style={{ width: `${c.amount_minor / max * 100}%` }} /></div>
              </div>)}
          </Card>}
      </section>
      <p className={css({ fontSize: "0.75rem", lineHeight: "1.3333", color: "#90a1b9" })}>{me.display_name}, these figures are computed by the server from recorded expenses.</p>
    </div>;
}
