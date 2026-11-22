import { css } from "../css";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTrip } from "../hooks/useTripData";
import { useAsync } from "../hooks/useAsync";
import { useConfig } from "../hooks/useConfig";
import { api } from "../services/api";
import { Button, EmptyState, ErrorState, Input, LoadingState, Select } from "../components/ui";
import { ExpenseCard } from "../components/Cards";
import { addDays, todayISO } from "../utils/text";
import { parseAmount } from "../utils/money";
export default function ExpensesPage() {
	const { trip, me, fmt, readOnly } = useTrip();
	const cfg = useConfig();
	const nav = useNavigate();
	const [q, setQ] = useState("");
	const [category, setCategory] = useState("");
	const [payer, setPayer] = useState("");
	const [member, setMember] = useState("");
	const [range, setRange] = useState("all");
	const [from, setFrom] = useState("");
	const [to, setTo] = useState("");
	const [min, setMin] = useState("");
	const [max, setMax] = useState("");
	const [deleted, setDeleted] = useState(false);
	const [filters, setFilters] = useState(false);
	const qs = useMemo(() => {
		const p = new URLSearchParams();
		const t = todayISO();
		if (q.trim()) p.set("q", q.trim());
		if (category) p.set("category", category);
		if (payer) p.set("payer", payer);
		if (member) p.set("member", member);
		if (range === "today") {
			p.set("date_from", t);
			p.set("date_to", t);
		}
		if (range === "yesterday") {
			const y = addDays(t, -1);
			p.set("date_from", y);
			p.set("date_to", y);
		}
		if (range === "week") {
			p.set("date_from", addDays(t, -6));
			p.set("date_to", t);
		}
		if (range === "custom") {
			if (from) p.set("date_from", from);
			if (to) p.set("date_to", to);
		}
		const mn = parseAmount(min), mx = parseAmount(max);
		if (mn) p.set("min_amount", String(mn));
		if (mx) p.set("max_amount", String(mx));
		if (deleted) p.set("include_deleted", "true");
		return p.toString();
	}, [
		q,
		category,
		payer,
		member,
		range,
		from,
		to,
		min,
		max,
		deleted
	]);
	const { data, error, loading, reload } = useAsync(() => api.get(`/api/trips/${trip.id}/expenses?${qs}`), [trip.id, qs]);
	const groups = useMemo(() => {
		const m = new Map();
		(data?.expenses ?? []).forEach((e) => m.set(e.expense_date, [...m.get(e.expense_date) ?? [], e]));
		return [...m.entries()];
	}, [data]);
	return <div className={css({ "& > :not(:last-child)": { marginBottom: "0.75rem" }, padding: "1rem" })}>
      <h1 className={css({ fontSize: "1.5rem", lineHeight: "1.3333", fontWeight: "700" })}>Expenses</h1>
      <div className={css({ display: "flex", gap: "0.5rem" })}>
        <Input type="search" placeholder="Search dinner, auto, food…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search expenses" />
        <Button variant="secondary" onClick={() => setFilters((v) => !v)} aria-expanded={filters}>Filter</Button>
      </div>
      <div className={css({ display: "flex", flexWrap: "wrap", gap: "0.5rem" })}>
        {[
		["all", "All"],
		["today", "Today"],
		["yesterday", "Yesterday"],
		["week", "This week"],
		["custom", "Custom"]
	].map(([k, l]) => <button key={k} onClick={() => setRange(k)} aria-pressed={range === k} className={css({ minHeight: "2.25rem", flexShrink: "0", borderRadius: "9999px", paddingInline: "1rem", fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "500" }, range === k ? { backgroundColor: "#4f46e5", color: "#fff", boxShadow: "0 0 0 1px #4f46e5" } : { backgroundColor: "#fff", boxShadow: "0 0 0 1px #cad5e2", ".dark &": { backgroundColor: "#0f172b", boxShadow: "0 0 0 1px #45556c" } })}>{l}</button>)}
      </div>
      {range === "custom" && <div className={css({ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "0.5rem" })}><Input type="date" aria-label="From date" value={from} onChange={(e) => setFrom(e.target.value)} /><Input type="date" aria-label="To date" value={to} onChange={(e) => setTo(e.target.value)} /></div>}
      {filters && <div className={css({
  display: "grid",
  gridTemplateColumns: "repeat(2,minmax(0,1fr))",
  gap: "0.5rem",
  borderRadius: "1rem",
  backgroundColor: "#fff",
  padding: "0.75rem",
  ".dark &": { backgroundColor: "#0f172b", boxShadow: "0 0 0 1px #1d293d" },
  boxShadow: "0 0 0 1px #e2e8f0"
})}>
          <Select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">Any category</option>{cfg.categories.map((c) => <option key={c}>{c}</option>)}</Select>
          <Select aria-label="Paid by" value={payer} onChange={(e) => setPayer(e.target.value)}><option value="">Any payer</option>{trip.members.map((m) => <option key={m.id} value={m.id}>{m.id === me.id ? "You" : m.display_name}</option>)}</Select>
          <Select aria-label="Involving member" value={member} onChange={(e) => setMember(e.target.value)}><option value="">Anyone involved</option>{trip.members.map((m) => <option key={m.id} value={m.id}>{m.id === me.id ? "You" : m.display_name}</option>)}</Select>
          <label className={css({ display: "flex", minHeight: "3rem", alignItems: "center", gap: "0.5rem", fontSize: "0.875rem", lineHeight: "1.4286" })}><input type="checkbox" className={css({ width: "1.25rem", height: "1.25rem", accentColor: "#4f39f6" })} checked={deleted} onChange={(e) => setDeleted(e.target.checked)} />Show deleted</label>
          <Input inputMode="decimal" placeholder="Min amount" value={min} onChange={(e) => setMin(e.target.value)} />
          <Input inputMode="decimal" placeholder="Max amount" value={max} onChange={(e) => setMax(e.target.value)} />
        </div>}
      {loading && !data ? <LoadingState /> : error ? <ErrorState error={error} onRetry={reload} /> : groups.length === 0 ? <EmptyState title="No expenses yet." text={qs ? "Nothing matches these filters." : "Add the first expense for this trip."} action={!readOnly && !qs && <Button onClick={() => nav(`/t/${trip.id}/expenses/new`)}>+ Add expense</Button>} /> : groups.map(([date, items]) => <section key={date} className={css({ "& > :not(:last-child)": { marginBottom: "0.5rem" } })}>
          <h2 className={css({ paddingTop: "0.5rem", fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "600", color: "#62748e" })}>{new Date(date + "T00:00:00").toLocaleDateString("en-IN", {
		weekday: "short",
		day: "numeric",
		month: "short",
		year: "numeric"
	})}</h2>
          {items.map((e) => <ExpenseCard key={e.id} e={e} meId={me.id} fmt={fmt} to={`/t/${trip.id}/expenses/${e.id}`} />)}
        </section>)}
    </div>;
}
