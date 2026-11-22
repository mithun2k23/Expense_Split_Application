import { css } from "../css";
import { GRADIENT, SHADOW_BRAND } from "../theme";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../services/api";
import { getToken } from "../services/session";
import { useAsync } from "../hooks/useAsync";
import { Button, EmptyState, Footer, ErrorState, Input, LoadingState, Modal, SectionTitle } from "../components/ui";
import { TripCard } from "../components/Cards";
import { parseJoinInput } from "../utils/text";
export function JoinPrompt({ onClose }) {
	const nav = useNavigate();
	const [v, setV] = useState("");
	const token = parseJoinInput(v);
	return <Modal title="Join a trip" onClose={onClose}>
      <p className={css({ marginBottom: "0.75rem", fontSize: "0.875rem", lineHeight: "1.4286", color: "#62748e" })}>Paste the invite link or code your friend sent you.</p>
      <Input value={v} onChange={(e) => setV(e.target.value)} placeholder="https://…/join/AbC123 or code" autoCapitalize="none" autoCorrect="off" onKeyDown={(e) => e.key === "Enter" && token && nav(`/join/${token}`)} />
      <Button sx={{ marginTop: "0.75rem", width: "100%" }} disabled={!token} onClick={() => nav(`/join/${token}`)}>Continue</Button>
    </Modal>;
}
export default function HomePage() {
	const hasToken = !!getToken();
	return hasToken ? <MyTrips /> : <Landing />;
}
function Landing() {
	const nav = useNavigate();
	const [join, setJoin] = useState(false);
	return <div className={css({
  marginInline: "auto",
  display: "flex",
  minHeight: "100dvh",
  maxWidth: "26rem", animation: "fadeUp 0.4s ease-out",
  flexDirection: "column",
  justifyContent: "center",
  gap: "1.5rem",
  padding: "1.5rem",
  textAlign: "center"
})}>
      <div><div className={css({
  marginInline: "auto",
  marginBottom: "1rem",
  display: "grid",
  width: "5rem",
  height: "5rem",
  placeItems: "center",
  borderRadius: "1.5rem",
  backgroundImage: GRADIENT,
  fontSize: "2.5rem",
  lineHeight: "1.1111",
  boxShadow: "0 18px 36px rgba(79, 70, 229, 0.4)",
  animation: "pop 0.4s ease-out"
})} aria-hidden>🧳</div>
        <h1 className={css({ fontSize: "2.5rem", lineHeight: "1.1", fontWeight: "800", letterSpacing: "-0.02em", backgroundImage: GRADIENT, backgroundClip: "text", WebkitBackgroundClip: "text", color: "transparent", WebkitTextFillColor: "transparent" })}>TripSplit</h1><p className={css({ marginTop: "0.5rem", fontSize: "1.0625rem", lineHeight: "1.5", color: "#62748e" })}>Split trip expenses with friends. Open trip → add expense → done.</p></div>
      <div className={css({ "& > :not(:last-child)": { marginBottom: "0.75rem" } })}><Button size="lg" sx={{ width: "100%" }} onClick={() => nav("/create")}>Create Trip</Button><Button size="lg" variant="secondary" sx={{ width: "100%" }} onClick={() => setJoin(true)}>Join Trip</Button></div>
      <p className={css({ fontSize: "0.75rem", lineHeight: "1.3333", color: "#90a1b9" })}>Private expense splitter for friends. No sign-up needed.</p>
      <Footer />
      {join && <JoinPrompt onClose={() => setJoin(false)} />}
    </div>;
}
function MyTrips() {
	const nav = useNavigate();
	const [join, setJoin] = useState(false);
	const { data, error, loading, reload } = useAsync(() => api.get("/api/trips"), []);
	if (!data) return loading ? <LoadingState /> : <ErrorState error={error} onRetry={reload} />;
	const active = data.trips.filter((t) => t.status === "active"), archived = data.trips.filter((t) => t.status === "archived");
	return <div className={css({ marginInline: "auto", maxWidth: "36rem", "& > :not(:last-child)": { marginBottom: "1rem" }, padding: "1rem" })}>
      <div className={css({ display: "flex", alignItems: "center", justifyContent: "space-between" })}><h1 className={css({ fontSize: "1.5rem", lineHeight: "1.3333", fontWeight: "700" })}>My Trips</h1><Link to="/create" className={css({
  display: "none",
  borderRadius: "0.75rem",
  backgroundImage: GRADIENT,
  boxShadow: SHADOW_BRAND,
  paddingInline: "1rem",
  paddingBlock: "0.625rem",
  fontWeight: "700",
  color: "#fff",
  "@media (min-width: 40rem)": { display: "block" }
})}>+ Create Trip</Link></div>
      {data.trips.length === 0 ? <EmptyState emoji="🧳" title="You don't have any trips yet." action={<Button onClick={() => nav("/create")}>Create your first trip</Button>} /> : <>
        <section><SectionTitle>Active</SectionTitle><div className={css({ "& > :not(:last-child)": { marginBottom: "0.5rem" } })}>{active.length ? active.map((t) => <TripCard key={t.id} trip={t} />) : <p className={css({ color: "#62748e" })}>No active trips.</p>}</div></section>
        {archived.length > 0 && <section><SectionTitle>Archived</SectionTitle><div className={css({ "& > :not(:last-child)": { marginBottom: "0.5rem" }, opacity: "0.8" })}>{archived.map((t) => <TripCard key={t.id} trip={t} />)}</div></section>}
      </>}
      <div className={css({ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "0.75rem", paddingTop: "0.5rem" })}><Button size="lg" onClick={() => nav("/create")}>+ Create Trip</Button><Button size="lg" variant="secondary" onClick={() => setJoin(true)}>Join Trip</Button></div>
      <Footer sx={{ paddingTop: "1.5rem" }} />
      {join && <JoinPrompt onClose={() => setJoin(false)} />}
    </div>;
}
