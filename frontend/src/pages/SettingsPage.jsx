import { css } from "../css";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTrip } from "../hooks/useTripData";
import { useToast } from "../hooks/useToast";
import { useConfig } from "../hooks/useConfig";
import { api, ApiError, download } from "../services/api";
import { Button, Card, ConfirmDialog, Field, Input, SectionTitle, Select } from "../components/ui";
import { InviteActions, copyText, shareOrCopy } from "../components/ShareInvite";
import { applyTheme, getTheme } from "../utils/theme";
function Toggle({ label, hint, checked, onChange, disabled }) {
	return <label className={css({ display: "flex", minHeight: "3rem", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }, disabled && { opacity: "0.6" })}>
      <span><span className={css({ display: "block", fontWeight: "500" })}>{label}</span>{hint && <span className={css({ display: "block", fontSize: "0.75rem", lineHeight: "1.3333", color: "#62748e" })}>{hint}</span>}</span>
      <input type="checkbox" role="switch" className={css({ width: "1.5rem", height: "1.5rem", flexShrink: "0", accentColor: "#4f39f6" })} checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    </label>;
}
export default function SettingsPage() {
	const { trip, me, reload, readOnly } = useTrip();
	const cfg = useConfig();
	const toast = useToast();
	const nav = useNavigate();
	const owner = me.role === "owner";
	const base = `/t/${trip.id}`;
	const [name, setName] = useState(trip.name);
	const [start, setStart] = useState(trip.start_date ?? "");
	const [end, setEnd] = useState(trip.end_date ?? "");
	const [myName, setMyName] = useState(me.display_name);
	const [upi, setUpi] = useState(me.upi_id ?? "");
	const [theme, setTheme] = useState(getTheme());
	const [confirm, setConfirm] = useState(null);
	const [typed, setTyped] = useState("");
	const [busy, setBusy] = useState(false);
	const run = async (fn, ok) => {
		setBusy(true);
		try {
			await fn();
			await reload();
			toast(ok);
		} catch (e) {
			toast(e instanceof ApiError ? e.message : "Something went wrong.", "error");
		} finally {
			setBusy(false);
		}
	};
	const patch = (body, ok = "Saved") => run(() => api.patch(`/api/trips/${trip.id}`, body), ok);
	const summary = async () => await api.get(`/api/trips/${trip.id}/summary-text`);
	return <div className={css({ "& > :not(:last-child)": { marginBottom: "1.25rem" }, padding: "1rem" })}>
      <h1 className={css({ fontSize: "1.5rem", lineHeight: "1.3333", fontWeight: "700" })}>Settings</h1>

      <section><SectionTitle>Share</SectionTitle>
        <Card sx={{ "& > :not(:last-child)": { marginBottom: "0.75rem" } }}>
          <InviteActions token={trip.invite_token} tripName={trip.name} />
          <div className={css({ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "0.5rem" })}>
            <Button variant="secondary" size="sm" onClick={async () => shareOrCopy({
		title: trip.name,
		text: await summary()
	}, toast)}>Share summary</Button>
            <Button variant="secondary" size="sm" onClick={async () => toast(await copyText(await summary()) ? "Summary copied" : "Couldn't copy")}>Copy for WhatsApp</Button>
            <Button variant="secondary" size="sm" onClick={() => download(`/api/trips/${trip.id}/export.csv`, `${trip.name}.csv`).catch((e) => toast(e.message, "error"))}>Export CSV</Button>
            <Button variant="secondary" size="sm" onClick={() => download(`/api/trips/${trip.id}/export.pdf`, `${trip.name}.pdf`).catch((e) => toast(e.message, "error"))}>Export PDF</Button>
          </div>
          {owner && !readOnly && <button className={css({ fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "600", color: "#4f46e5" })} onClick={() => setConfirm("regen")}>Regenerate invite link</button>}
        </Card>
      </section>

      <section><SectionTitle>More</SectionTitle>
        <Card sx={{ "& > :not(:last-child)": { borderBottomWidth: "1px", borderBottomStyle: "solid", borderColor: "#f1f5f9" }, ".dark &": { "& > :not(:last-child)": { borderColor: "#1d293d" } }, padding: "0" }}>
          {[
		["activity", "🕘 Activity"],
		["members", "👥 Members"],
		["stats", "📊 Statistics"]
	].map(([to, l]) => <Link key={to} to={`${base}/${to}`} className={css({ display: "flex", minHeight: "3rem", alignItems: "center", paddingInline: "1rem", fontWeight: "500" })}>{l}</Link>)}
        </Card>
      </section>

      <section><SectionTitle>You</SectionTitle>
        <Card sx={{ "& > :not(:last-child)": { marginBottom: "0.75rem" } }}>
          <Field label="Your name in this trip"><Input value={myName} onChange={(e) => setMyName(e.target.value)} maxLength={60} /></Field>
          {cfg.upi_enabled && <Field label="Your UPI ID (optional)" hint="Friends can tap 'Pay via UPI' to open their UPI app. Nothing is processed here."><Input value={upi} onChange={(e) => setUpi(e.target.value)} placeholder="name@upi" autoCapitalize="none" /></Field>}
          <Button variant="secondary" loading={busy} disabled={!myName.trim() || readOnly} onClick={() => run(() => api.patch(`/api/trips/${trip.id}/members/me`, {
		display_name: myName.trim(),
		upi_id: upi.trim()
	}), "Profile saved")}>Save profile</Button>
          <Field label="Appearance"><Select value={theme} onChange={(e) => {
		const t = e.target.value;
		setTheme(t);
		applyTheme(t);
	}}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></Select></Field>
        </Card>
      </section>

      <section><SectionTitle>Trip</SectionTitle>
        <Card sx={{ "& > :not(:last-child)": { marginBottom: "0.75rem" } }}>
          <Field label="Trip name"><Input value={name} onChange={(e) => setName(e.target.value)} disabled={!owner || readOnly} maxLength={80} /></Field>
          <div className={css({ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "0.75rem" })}>
            <Field label="Start date"><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} disabled={!owner || readOnly} /></Field>
            <Field label="End date"><Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} disabled={!owner || readOnly} /></Field>
          </div>
          <Field label="Currency"><Input value={trip.currency} disabled /></Field>
          {owner && !readOnly && <Button loading={busy} disabled={!name.trim()} onClick={() => patch({
		name: name.trim(),
		start_date: start || null,
		end_date: end || null
	})}>Save trip</Button>}
          <div className={css({ borderTopStyle: "solid", borderTopWidth: "1px", borderColor: "#f1f5f9", paddingTop: "0.5rem", ".dark &": { borderColor: "#1d293d" } })}>
            <Toggle label="Simplify debts" hint="Show the fewest payments needed. Raw accounting data never changes." checked={trip.simplify_debts} disabled={!owner || readOnly} onChange={(v) => patch({ simplify_debts: v })} />
            <Toggle label="Members can edit expenses" checked={trip.allow_edit} disabled={!owner || readOnly} onChange={(v) => patch({ allow_edit: v })} />
            <Toggle label="Members can delete expenses" checked={trip.allow_delete} disabled={!owner || readOnly} onChange={(v) => patch({ allow_delete: v })} />
            {!owner && <p className={css({ fontSize: "0.75rem", lineHeight: "1.3333", color: "#62748e" })}>Only the trip creator can change these.</p>}
          </div>
        </Card>
      </section>

      {owner && <section><SectionTitle>Danger zone</SectionTitle>
          <Card sx={{ "& > :not(:last-child)": { marginBottom: "0.5rem" } }}>
            {readOnly ? <Button variant="secondary" sx={{ width: "100%" }} loading={busy} onClick={() => run(() => api.post(`/api/trips/${trip.id}/unarchive`), "Trip reopened")}>Unarchive trip</Button> : <Button variant="secondary" sx={{ width: "100%" }} onClick={() => setConfirm("archive")}>Archive trip</Button>}
            <Button variant="danger" sx={{ width: "100%" }} onClick={() => setConfirm("delete")}>Delete trip</Button>
          </Card>
        </section>}

      {confirm === "archive" && <ConfirmDialog title="Archive trip?" message="Archived trips become read-only. You can unarchive any time." confirmLabel="Archive" danger={false} onClose={() => setConfirm(null)} onConfirm={async () => {
		await run(() => api.post(`/api/trips/${trip.id}/archive`), "Trip archived");
		setConfirm(null);
	}} />}
      {confirm === "regen" && <ConfirmDialog title="Regenerate invite link?" message="The old link and QR code will stop working." confirmLabel="Regenerate" danger={false} onClose={() => setConfirm(null)} onConfirm={async () => {
		await run(() => api.post(`/api/trips/${trip.id}/invite/regenerate`), "New invite link ready");
		setConfirm(null);
	}} />}
      {confirm === "delete" && <ConfirmDialog title="Delete trip?" message="Deleting this trip permanently removes its expenses, settlements and activity. This can't be undone." onClose={() => {
		setConfirm(null);
		setTyped("");
	}} onConfirm={async () => {
		if (cfg.purge_enabled ? !typed : typed !== trip.name) {
			toast(cfg.purge_enabled ? "Enter the admin password" : "Type the trip name to confirm", "error");
			return;
		}
		try {
			if (cfg.purge_enabled) await api.post(`/api/trips/${trip.id}/purge`, { password: typed });
			else await api.del(`/api/trips/${trip.id}`);
			toast("Trip deleted");
			nav("/", { replace: true });
		} catch (e) {
			toast(e instanceof ApiError ? e.message : "Couldn't delete", "error");
		}
	}}>
          {cfg.purge_enabled
            ? <Field label="Admin password"><Input type="password" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} /></Field>
            : <Field label={`Type "${trip.name}" to confirm`}><Input value={typed} onChange={(e) => setTyped(e.target.value)} /></Field>}
        </ConfirmDialog>}
    </div>;
}
