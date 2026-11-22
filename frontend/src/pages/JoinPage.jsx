import { css } from "../css";
import { useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { api, ApiError } from "../services/api";
import { getToken, setToken } from "../services/session";
import { useAsync } from "../hooks/useAsync";
import { Button, Card, ErrorState, Field, Input, LoadingState } from "../components/ui";
import { MemberAvatar } from "../components/MemberAvatar";
export default function JoinPage() {
	const { token = "" } = useParams();
	const nav = useNavigate();
	const { data, error, loading, reload } = useAsync(() => api.get(`/api/join/${token}`), [token]);
	const [name, setName] = useState(() => localStorage.getItem("tripsplit.myname") ?? "");
	const [busy, setBusy] = useState(false);
	const [err, setErr] = useState(null);
	if (!data) return loading ? <LoadingState /> : <ErrorState error={error} onRetry={reload} />;
	async function finish(r) {
		if (r.token) setToken(r.token);
		nav(`/t/${r.trip_id}`, { replace: true });
	}
	async function join() {
		setBusy(true);
		setErr(null);
		try {
			try {
				localStorage.setItem("tripsplit.myname", name.trim());
			} catch {}
			await finish(await api.post(`/api/join/${token}`, { name: name.trim() }));
		} catch (e) {
			setErr(e instanceof ApiError ? e.message : "Something went wrong.");
			setBusy(false);
		}
	}
	async function claim(memberId) {
		setBusy(true);
		setErr(null);
		try {
			await finish(await api.post(`/api/join/${token}/claim`, { member_id: memberId }));
		} catch (e) {
			setErr(e instanceof ApiError ? e.message : "Something went wrong.");
			setBusy(false);
		}
	}
	return <div className={css({ marginInline: "auto", maxWidth: "24rem", "& > :not(:last-child)": { marginBottom: "1.25rem" }, padding: "1.5rem" })}>
      <div className={css({ textAlign: "center" })}><div className={css({
  marginInline: "auto",
  marginBottom: "0.75rem",
  display: "grid",
  width: "4rem",
  height: "4rem",
  placeItems: "center",
  borderRadius: "1rem",
  backgroundColor: "#4f46e5",
  fontSize: "1.875rem",
  lineHeight: "1.2"
})} aria-hidden>🧳</div>
        <h1 className={css({ fontSize: "1.5rem", lineHeight: "1.3333", fontWeight: "700" })}>You've been invited to {data.trip_name}</h1>
        <p className={css({ marginTop: "0.25rem", color: "#62748e" })}>Created by {data.creator} · {data.member_count} members</p></div>
      <Card>
        <p className={css({ marginBottom: "0.5rem", fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "600", color: "#62748e" })}>Already in this trip</p>
        <ul className={css({ "& > :not(:last-child)": { marginBottom: "0.25rem" } })}>{data.members.map((m) => <li key={m.id} className={css({ display: "flex", alignItems: "center", gap: "0.75rem" })}><MemberAvatar name={m.display_name} color={m.color} size={30} /><span className={css({ flex: "1", fontWeight: "500" })}>{m.display_name}</span>
            <button disabled={busy} onClick={() => claim(m.id)} className={css({
  minHeight: "2.25rem",
  borderRadius: "0.5rem",
  paddingInline: "0.5rem",
  fontSize: "0.75rem",
  lineHeight: "1.3333",
  fontWeight: "600",
  color: "#4f46e5",
  "&:hover": { backgroundColor: "#eef2ff" },
  ".dark &": { "&:hover": { backgroundColor: "#1d293d" } }
})}>That's me</button></li>)}</ul>
        <p className={css({ marginTop: "0.5rem", fontSize: "0.75rem", lineHeight: "1.3333", color: "#90a1b9" })}>Already joined on another phone? Tap "That's me" next to your name.</p>
      </Card>
      <Field label="Your name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={60} autoFocus onKeyDown={(e) => e.key === "Enter" && name.trim() && join()} /></Field>
      {err && <p role="alert" className={css({ fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "500", color: "#e7000b" })}>{err}</p>}
      <Button size="lg" sx={{ width: "100%" }} loading={busy} disabled={!name.trim()} onClick={join}>{busy ? "Joining…" : "Join Trip"}</Button>
      {getToken() && <p className={css({ textAlign: "center", fontSize: "0.75rem", lineHeight: "1.3333", color: "#90a1b9" })}>If you've already joined, you'll be taken straight to the trip.</p>}
      <Link to="/" className={css({ display: "block", textAlign: "center", fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "600", color: "#4f46e5" })}>Cancel</Link>
    </div>;
}
