import { css } from "../css";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button, Card, Field, Input, LoadingState, ErrorState } from "../components/ui";
import { CurrencyInput } from "../components/CurrencyInput";
import { MemberSelector } from "../components/MemberSelector";
import { SplitSelector, toRows } from "../components/SplitSelector";
import { api, ApiError } from "../services/api";
import { loadPrefs, newKey, savePrefs } from "../services/session";
import { useTrip } from "../hooks/useTripData";
import { useToast } from "../hooks/useToast";
import { useAsync } from "../hooks/useAsync";
import { useConfig } from "../hooks/useConfig";
import { bpToPlain, minorToPlain, parseAmount } from "../utils/money";
import { previewSplit } from "../utils/split";
import { todayISO } from "../utils/text";
export default function ExpenseFormPage() {
	const { eid } = useParams();
	const { trip } = useTrip();
	if (!eid) return <ExpenseForm existing={null} />;
	return <EditLoader tripId={trip.id} eid={eid} />;
}
function EditLoader({ tripId, eid }) {
	const { data, error, loading, reload } = useAsync(() => api.get(`/api/expenses/${eid}`), [eid]);
	if (!data) return loading ? <LoadingState /> : <ErrorState error={error} onRetry={reload} />;
	return <ExpenseForm existing={data.expense} key={tripId + eid} />;
}
function ExpenseForm({ existing }) {
	const { trip, me, reload, fmt, readOnly } = useTrip();
	const nav = useNavigate();
	const toast = useToast();
	const cfg = useConfig();
	const members = trip.members;
	const base = `/t/${trip.id}`;
	const prefs = useMemo(() => loadPrefs(trip.id, {
		type: "equal",
		included: members.map((m) => m.id)
	}), [trip.id]);
	const [desc, setDesc] = useState(existing?.description ?? "");
	const [amount, setAmount] = useState(existing ? minorToPlain(existing.amount_minor) : "");
	const [payer, setPayer] = useState(existing?.paid_by_member_id ?? me.id);
	const [type, setType] = useState(existing?.split_type ?? prefs.type);
	const [category, setCategory] = useState(existing?.category ?? "");
	const [date, setDate] = useState(existing?.expense_date ?? todayISO());
	const [map, setMap] = useState(() => {
		const out = {};
		members.forEach((m) => {
			const s = existing?.splits.find((x) => x.member_id === m.id);
			let text = "";
			if (s) text = existing.split_type === "exact" ? minorToPlain(s.amount_minor) : existing.split_type === "percentage" ? bpToPlain(s.percentage ?? 0) : existing.split_type === "shares" ? String(s.shares ?? 1) : "";
			out[m.id] = {
				included: existing ? !!s : prefs.included.includes(m.id),
				text
			};
		});
		return out;
	});
	const [busy, setBusy] = useState(false);
	const [err, setErr] = useState(null);
	const idem = useRef(newKey());
	useEffect(() => {
		if (!existing && !prefs.included.length) setMap((m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, {
			...v,
			included: true
		}])));
	}, []);
	const amountMinor = parseAmount(amount) ?? 0;
	const rows = toRows(type, members, map);
	const check = previewSplit(amountMinor, type, rows, fmt);
	const canSubmit = !!desc.trim() && amountMinor > 0 && !check.error && !busy && !readOnly;
	async function submit(ev) {
		ev.preventDefault();
		if (!canSubmit) return;
		setBusy(true);
		setErr(null);
		const body = {
			description: desc.trim(),
			amount_minor: amountMinor,
			paid_by_member_id: payer,
			split_type: type,
			category: category || null,
			expense_date: date,
			splits: rows.filter((r) => r.included).map((r) => ({
				member_id: r.memberId,
				value: type === "equal" ? 0 : r.value
			}))
		};
		try {
			if (existing) await api.put(`/api/expenses/${existing.id}`, body);
			else await api.post(`/api/trips/${trip.id}/expenses`, body, { "Idempotency-Key": idem.current });
			savePrefs(trip.id, {
				type,
				included: rows.filter((r) => r.included).map((r) => r.memberId)
			});
			await reload();
			toast(existing ? "Expense updated" : "Expense added");
			nav(existing ? `${base}/expenses/${existing.id}` : base, { replace: true });
		} catch (e) {
			setErr(e instanceof ApiError ? e.message : "Something went wrong.");
			setBusy(false);
		}
	}
	return <form onSubmit={submit} className={css({ marginInline: "auto", maxWidth: "36rem", "& > :not(:last-child)": { marginBottom: "1rem" }, padding: "1rem", paddingBottom: "8rem" })}>
      <h1 className={css({ fontSize: "1.5rem", lineHeight: "1.3333", fontWeight: "700" })}>{existing ? "Edit expense" : "Add expense"}</h1>
      {readOnly && <p className={css({ borderRadius: "0.75rem", backgroundColor: "#fef3c6", padding: "0.75rem", fontSize: "0.875rem", lineHeight: "1.4286", color: "#7b3306" })}>This trip is archived and read-only.</p>}
      <Card sx={{ "& > :not(:last-child)": { marginBottom: "1rem" } }}>
        <Field label="Description"><Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Dinner" maxLength={120} autoFocus={!existing} /></Field>
        <CurrencyInput big label="Amount" value={amount} onChange={setAmount} currency={trip.currency} />
        <MemberSelector members={members} meId={me.id} value={payer} onChange={setPayer} />
      </Card>
      <Card>
        <SplitSelector members={members} meId={me.id} type={type} onType={setType} map={map} onMap={setMap} amountMinor={amountMinor} fmt={fmt} />
      </Card>
      <Card sx={{ "& > :not(:last-child)": { marginBottom: "1rem" } }}>
        <Field label="Category (optional)">
          <div className={css({ display: "flex", flexWrap: "wrap", gap: "0.5rem" })}>
            {cfg.categories.map((c) => <button type="button" key={c} aria-pressed={category === c} onClick={() => setCategory(category === c ? "" : c)} className={css({ minHeight: "2.5rem", borderRadius: "9999px", paddingInline: "1rem", fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "500" }, category === c ? { backgroundColor: "#4f46e5", color: "#fff", boxShadow: "0 0 0 1px #4f46e5" } : { backgroundColor: "#fff", boxShadow: "0 0 0 1px #cad5e2", ".dark &": { backgroundColor: "#0f172b", boxShadow: "0 0 0 1px #45556c" } })}>{c}</button>)}
          </div>
        </Field>
        <Field label="Date"><Input type="date" value={date} max="2100-01-01" onChange={(e) => setDate(e.target.value)} /></Field>
      </Card>
      {err && <p role="alert" className={css({
  borderRadius: "0.75rem",
  backgroundColor: "#fef2f2",
  padding: "0.75rem",
  fontSize: "0.875rem",
  lineHeight: "1.4286",
  fontWeight: "500",
  color: "#c10007",
  ".dark &": { backgroundColor: "#460809", color: "#ffc9c9" }
})}>{err}</p>}
      <div className={css({
  paddingBottom: "max(env(safe-area-inset-bottom), 0px)",
  position: "fixed",
  insetInline: "0",
  bottom: "0",
  zIndex: "30",
  borderTopStyle: "solid",
  borderTopWidth: "1px",
  borderColor: "#e2e8f0",
  backgroundColor: "rgba(255, 255, 255, 0.95)",
  ".dark &": { backgroundColor: "rgba(2, 6, 24, 0.95)", borderColor: "#1d293d" },
  padding: "0.75rem",
  backdropFilter: "blur(10px)",
  "@media (min-width: 64rem)": { left: "16rem" }
})}>
        <div className={css({ marginInline: "auto", display: "flex", maxWidth: "36rem", gap: "0.75rem" })}>
          <Button type="button" variant="secondary" sx={{ flex: "1" }} onClick={() => nav(-1)}>Cancel</Button>
          <Button type="submit" size="lg" sx={{ flex: "2" }} disabled={!canSubmit} loading={busy}>{busy ? existing ? "Saving…" : "Adding expense…" : existing ? "Save changes" : "Add expense"}</Button>
        </div>
      </div>
    </form>;
}
