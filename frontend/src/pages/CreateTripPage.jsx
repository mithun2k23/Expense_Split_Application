import { css } from "../css";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, ApiError } from "../services/api";
import { setToken } from "../services/session";
import { Button, Card, Field, Input, Select } from "../components/ui";
import { InviteActions, inviteUrl } from "../components/ShareInvite";
const CURRENCIES = [
	["INR", "₹ INR"],
	["USD", "$ USD"],
	["EUR", "€ EUR"],
	["GBP", "£ GBP"]
];
export default function CreateTripPage() {
	const nav = useNavigate();
	const [name, setName] = useState("");
	const [you, setYou] = useState(() => localStorage.getItem("tripsplit.myname") ?? "");
	const [start, setStart] = useState("");
	const [end, setEnd] = useState("");
	const [currency, setCurrency] = useState("INR");
	const [busy, setBusy] = useState(false);
	const [err, setErr] = useState(null);
	const [created, setCreated] = useState(null);
	async function submit(e) {
		e.preventDefault();
		setBusy(true);
		setErr(null);
		try {
			const r = await api.post("/api/trips", {
				name: name.trim(),
				your_name: you.trim(),
				currency,
				start_date: start || null,
				end_date: end || null
			});
			if (r.token) setToken(r.token);
			try {
				localStorage.setItem("tripsplit.myname", you.trim());
			} catch {}
			setCreated(r.trip);
		} catch (x) {
			setErr(x instanceof ApiError ? x.message : "Something went wrong.");
		} finally {
			setBusy(false);
		}
	}
	if (created) return <div className={css({ marginInline: "auto", maxWidth: "24rem", "& > :not(:last-child)": { marginBottom: "1rem" }, padding: "1.5rem", textAlign: "center" })}>
      <div className={css({ fontSize: "3rem", lineHeight: "1" })} aria-hidden>🎉</div>
      <h1 className={css({ fontSize: "1.5rem", lineHeight: "1.3333", fontWeight: "700" })}>Your trip has been created.</h1>
      <p className={css({ color: "#62748e" })}>Send this link to your friends so they can join <b>{created.name}</b>.</p>
      <Card sx={{ textAlign: "left", fontSize: "0.875rem", lineHeight: "1.4286", wordBreak: "break-all" }}>{inviteUrl(created.invite_token)}</Card>
      <InviteActions token={created.invite_token} tripName={created.name} />
      <Button size="lg" sx={{ width: "100%" }} onClick={() => nav(`/t/${created.id}`)}>Open trip</Button>
    </div>;
	return <form onSubmit={submit} className={css({ marginInline: "auto", maxWidth: "24rem", "& > :not(:last-child)": { marginBottom: "1rem" }, padding: "1.5rem" })}>
      <Link to="/" className={css({ fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "600", color: "#4f46e5" })}>← Back</Link>
      <h1 className={css({ fontSize: "1.5rem", lineHeight: "1.3333", fontWeight: "700" })}>Create Trip</h1>
      <Field label="Trip name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Goa Trip 2026" maxLength={80} autoFocus required /></Field>
      <Field label="Your name"><Input value={you} onChange={(e) => setYou(e.target.value)} placeholder="Your name" maxLength={60} required /></Field>
      <div className={css({ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "0.75rem" })}>
        <Field label="Start date (optional)"><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="End date (optional)"><Input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} /></Field>
      </div>
      <Field label="Currency"><Select value={currency} onChange={(e) => setCurrency(e.target.value)}>{CURRENCIES.map(([c, l]) => <option key={c} value={c}>{l}</option>)}</Select></Field>
      {err && <p role="alert" className={css({ fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "500", color: "#e7000b" })}>{err}</p>}
      <Button type="submit" size="lg" sx={{ width: "100%" }} loading={busy} disabled={!name.trim() || !you.trim()}>{busy ? "Creating…" : "Create Trip"}</Button>
    </form>;
}
