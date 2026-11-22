import { css } from "../css";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTrip } from "../hooks/useTripData";
import { useAsync } from "../hooks/useAsync";
import { useToast } from "../hooks/useToast";
import { useConfig } from "../hooks/useConfig";
import { api, ApiError } from "../services/api";
import { newKey } from "../services/session";
import { Button, ConfirmDialog, ErasePrompt, EmptyState, Field, Input, Modal, Select, SectionTitle } from "../components/ui";
import { CurrencyInput } from "../components/CurrencyInput";
import { SettlementCard, SettlementHistoryRow } from "../components/Cards";
import { minorToPlain, parseAmount } from "../utils/money";
import { todayISO, upiLink } from "../utils/text";
import { useRef } from "react";
export function SettleModal({ suggestion, existing, onClose }) {
	const { trip, me, reload, fmt } = useTrip();
	const cfg = useConfig();
	const toast = useToast();
	const [from, setFrom] = useState(existing?.from_member_id ?? suggestion?.from_member ?? me.id);
	const [to, setTo] = useState(existing?.to_member_id ?? suggestion?.to_member ?? trip.members.find((m) => m.id !== me.id)?.id ?? "");
	const [amount, setAmount] = useState(existing ? minorToPlain(existing.amount_minor) : suggestion ? minorToPlain(suggestion.amount_minor) : "");
	const [method, setMethod] = useState(existing?.payment_method ?? "Cash");
	const [note, setNote] = useState(existing?.note ?? "");
	const [date, setDate] = useState(existing?.settlement_date ?? todayISO());
	const [busy, setBusy] = useState(false);
	const [err, setErr] = useState(null);
	const [overpay, setOverpay] = useState(false);
	const key = useRef(newKey());
	const minor = parseAmount(amount) ?? 0;
	const name = (id) => id === me.id ? "You" : trip.members.find((m) => m.id === id)?.display_name;
	const partial = suggestion && minor > 0 && minor < suggestion.amount_minor;
	async function save() {
		setBusy(true);
		setErr(null);
		const body = {
			from_member_id: from,
			to_member_id: to,
			amount_minor: minor,
			payment_method: method,
			note: note || null,
			settlement_date: date,
			allow_overpay: overpay
		};
		try {
			if (existing) await api.put(`/api/settlements/${existing.id}`, body);
			else await api.post(`/api/trips/${trip.id}/settlements`, body, { "Idempotency-Key": key.current });
			await reload();
			toast(existing ? "Payment updated" : "Payment recorded");
			onClose();
		} catch (e) {
			const m = e instanceof ApiError ? e : null;
			setErr(m?.message ?? "Something went wrong.");
			if (m?.code === "SETTLEMENT_EXCEEDS_BALANCE") setOverpay(false);
			setBusy(false);
		}
	}
	return <Modal title={existing ? "Edit payment" : "Mark as paid"} onClose={onClose}>
      <div className={css({ "& > :not(:last-child)": { marginBottom: "0.75rem" } })}>
        <div className={css({ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "0.75rem" })}>
          <Field label="Paid by"><Select value={from} onChange={(e) => setFrom(e.target.value)}>{trip.members.map((m) => <option key={m.id} value={m.id}>{name(m.id)}</option>)}</Select></Field>
          <Field label="Paid to"><Select value={to} onChange={(e) => setTo(e.target.value)}>{trip.members.map((m) => <option key={m.id} value={m.id}>{name(m.id)}</option>)}</Select></Field>
        </div>
        <CurrencyInput label="Amount" value={amount} onChange={setAmount} currency={trip.currency} big />
        {partial && <p className={css({ fontSize: "0.875rem", lineHeight: "1.4286", color: "#62748e" })}>Partial payment — {fmt(suggestion.amount_minor - minor)} will still be owed.</p>}
        <div className={css({ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "0.75rem" })}>
          <Field label="Method"><Select value={method} onChange={(e) => setMethod(e.target.value)}>{cfg.payment_methods.map((m) => <option key={m}>{m}</option>)}</Select></Field>
          <Field label="Date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        </div>
        <Field label="Note (optional)"><Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} /></Field>
        {err && <div role="alert" className={css({
  borderRadius: "0.75rem",
  backgroundColor: "#fef2f2",
  padding: "0.75rem",
  fontSize: "0.875rem",
  lineHeight: "1.4286",
  color: "#c10007",
  ".dark &": { backgroundColor: "#460809", color: "#ffc9c9" }
})}>
          {err}
          {err.includes("exceeds") && <label className={css({ marginTop: "0.5rem", display: "flex", alignItems: "center", gap: "0.5rem", fontWeight: "500" })}><input type="checkbox" className={css({ width: "1.25rem", height: "1.25rem" })} checked={overpay} onChange={(e) => setOverpay(e.target.checked)} />Record it anyway</label>}
        </div>}
        <Button sx={{ width: "100%" }} size="lg" loading={busy} disabled={!minor || from === to} onClick={save}>{busy ? "Settling…" : existing ? "Save" : "Save payment"}</Button>
      </div>
    </Modal>;
}
export default function SettlePage() {
	const { trip, overview, me, fmt, readOnly, reload } = useTrip();
	const toast = useToast();
	const nav = useNavigate();
	const { data, reload: reloadHist } = useAsync(() => api.get(`/api/trips/${trip.id}/settlements`), [trip.id, overview.balances.map((b) => b.net_balance_minor).join()]);
	const [pay, setPay] = useState(null);
	const [del, setDel] = useState(null);
	const cfg = useConfig();
	const [erase, setErase] = useState(null);
	const canTouch = (s) => me.role === "owner" || [
		s.created_by,
		s.from_member_id,
		s.to_member_id
	].includes(me.id);
	async function remove(s) {
		try {
			await api.del(`/api/settlements/${s.id}`);
			await reload();
			await reloadHist();
			toast("Payment deleted");
			setDel(null);
		} catch (e) {
			toast(e instanceof ApiError ? e.message : "Couldn't delete", "error");
		}
	}
	async function purge(password) {
		await api.post(`/api/settlements/${erase.id}/purge`, { password });
		await reload();
		await reloadHist();
		toast("Erased from history");
		setErase(null);
	}
	return <div className={css({ "& > :not(:last-child)": { marginBottom: "1rem" }, padding: "1rem" })}>
      <h1 className={css({ fontSize: "1.5rem", lineHeight: "1.3333", fontWeight: "700" })}>Settle up</h1>
      {overview.expense_count === 0 && (data?.settlements.length ?? 0) === 0 ? <EmptyState title="No expenses yet." text="Add the first expense for this trip." action={!readOnly && <Button onClick={() => nav(`/t/${trip.id}/expenses/new`)}>+ Add expense</Button>} /> : overview.everyone_settled ? <EmptyState emoji="🎉" title="🎉 Everyone is settled!" text="Nobody owes anybody anything." /> : <div className={css({ "& > :not(:last-child)": { marginBottom: "0.75rem" } })}>{overview.suggestions.map((s, i) => {
		const to = trip.members.find((m) => m.id === s.to_member);
		return <SettlementCard key={i} s={s} meId={me.id} fmt={fmt} readOnly={readOnly} onPay={() => setPay({ s })} upiHref={s.from_member === me.id && to?.upi_id ? upiLink(to.upi_id, to.display_name, s.amount_minor, trip.name) : null} />;
	})}
          {!overview.simplify_debts && <p className={css({ fontSize: "0.75rem", lineHeight: "1.3333", color: "#62748e" })}>Showing direct debts (simplify is off in Settings).</p>}</div>}
      {!readOnly && <Button variant="secondary" sx={{ width: "100%" }} onClick={() => setPay({})}>Record a different payment</Button>}
      <section>
        <SectionTitle>Settlements</SectionTitle>
        {(data?.settlements.length ?? 0) === 0 ? <p className={css({ fontSize: "0.875rem", lineHeight: "1.4286", color: "#62748e" })}>No payments recorded yet.</p> : <div className={css({ "& > :not(:last-child)": { marginBottom: "0.5rem" } })}>{data.settlements.map((s) => <SettlementHistoryRow key={s.id} s={s} fmt={fmt} onEdit={!readOnly && canTouch(s) ? () => setPay({ edit: s }) : undefined} onDelete={!readOnly && canTouch(s) ? () => setDel(s) : undefined} onErase={cfg.purge_enabled && !readOnly ? () => setErase(s) : undefined} />)}</div>}
      </section>
      {pay && <SettleModal suggestion={pay.s} existing={pay.edit} onClose={() => {
		setPay(null);
		reloadHist();
	}} />}
      {erase && <ErasePrompt what="this payment" onErase={purge} onClose={() => setErase(null)} />}
      {del && <ConfirmDialog title="Delete payment?" message="The original debt will come back and everyone's balances will change." onConfirm={() => remove(del)} onClose={() => setDel(null)} />}
    </div>;
}
