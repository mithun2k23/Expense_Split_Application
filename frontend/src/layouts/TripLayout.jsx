import { css } from "../css";
import { GRADIENT, GRADIENT_SOFT, SHADOW_BRAND, TRANSITION } from "../theme";
import { NavLink, Outlet, useLocation, useNavigate, useParams, Link } from "react-router-dom";
import { TripProvider, useTrip } from "../hooks/useTripData";
import { useOnline } from "../hooks/useOnline";
import { Banner, Footer } from "../components/ui";
import { BalanceCard } from "../components/Cards";
const MOBILE = [
	{
		to: "",
		label: "Home",
		icon: "🏠",
		end: true
	},
	{
		to: "expenses",
		label: "Expenses",
		icon: "🧾"
	},
	{
		to: "balances",
		label: "Balances",
		icon: "⚖️"
	},
	{
		to: "settle",
		label: "Settle",
		icon: "🤝"
	},
	{
		to: "settings",
		label: "Settings",
		icon: "⚙️"
	}
];
const DESKTOP = [
	{
		to: "",
		label: "Dashboard",
		icon: "🏠",
		end: true
	},
	{
		to: "expenses",
		label: "Expenses",
		icon: "🧾"
	},
	{
		to: "balances",
		label: "Balances",
		icon: "⚖️"
	},
	{
		to: "settle",
		label: "Settle up",
		icon: "🤝"
	},
	{
		to: "activity",
		label: "Activity",
		icon: "🕘"
	},
	{
		to: "members",
		label: "Members",
		icon: "👥"
	},
	{
		to: "stats",
		label: "Statistics",
		icon: "📊"
	},
	{
		to: "settings",
		label: "Settings",
		icon: "⚙️"
	}
];
export default function TripLayout() {
	const { tripId } = useParams();
	return <TripProvider tripId={tripId}><Shell /></TripProvider>;
}
function Shell() {
	const { trip, overview, me, fmt, readOnly } = useTrip();
	const online = useOnline();
	const loc = useLocation();
	const nav = useNavigate();
	const base = `/t/${trip.id}`;
	const onForm = /\/expenses\/(new|[^/]+\/edit)$/.test(loc.pathname);
	const link = (isActive, desktop) => css(
		desktop
			? { display: "flex", minHeight: "2.75rem", alignItems: "center", gap: "0.75rem", borderRadius: "0.875rem", paddingInline: "0.875rem", fontWeight: "500", ...TRANSITION }
			: { display: "flex", minHeight: "3.75rem", flex: "1", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "0.125rem", fontSize: "0.6875rem", lineHeight: "1.2", fontWeight: "600", ...TRANSITION },
		desktop
			? isActive
				? { backgroundImage: GRADIENT_SOFT, color: "#4338ca", fontWeight: "600", boxShadow: "inset 3px 0 0 #4f46e5", ".dark &": { backgroundImage: "none", backgroundColor: "#1d293d", color: "#e0e7ff" } }
				: { color: "#45556c", "&:hover": { backgroundColor: "#f1f5f9", color: "#1d293d" }, ".dark &": { color: "#cad5e2", "&:hover": { backgroundColor: "#1d293d", color: "#fff" } } }
			: { color: isActive ? "#4f46e5" : "#64748b", ".dark &": { color: isActive ? "#a5b4fc" : "#90a1b9" } },
	);
	const pill = (isActive) => css({ display: "grid", placeItems: "center", width: "3.25rem", height: "1.875rem", borderRadius: "9999px", fontSize: "1.25rem", lineHeight: "1", ...TRANSITION }, isActive && { backgroundColor: "#e0e7ff", ".dark &": { backgroundColor: "#312e81" } });
	return <div className={css({ minHeight: "100dvh", "@media (min-width: 64rem)": { display: "flex" } })}>
      {/* desktop sidebar */}
      <aside className={css({
  display: "none",
  width: "16rem",
  flexShrink: "0",
  flexDirection: "column",
  gap: "0.25rem",
  borderRightStyle: "solid",
  borderRightWidth: "1px",
  borderColor: "#e2e8f0",
  backgroundColor: "#fff",
  padding: "1rem",
  "@media (min-width: 64rem)": { display: "flex" },
  ".dark &": { borderColor: "#1d293d", backgroundColor: "#0f172b" }
})}>
        <Link to="/" className={css({ marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.625rem", fontSize: "1.125rem", lineHeight: "1.5556", fontWeight: "800" })}>
          <span className={css({ display: "grid", placeItems: "center", width: "2.25rem", height: "2.25rem", borderRadius: "0.75rem", backgroundImage: GRADIENT, boxShadow: SHADOW_BRAND, fontSize: "1.125rem" })} aria-hidden>🧳</span>TripSplit
        </Link>
        <div className={css({ marginBottom: "0.75rem", borderRadius: "0.875rem", backgroundImage: GRADIENT_SOFT, padding: "0.75rem", ".dark &": { backgroundImage: "none", backgroundColor: "#1d293d" } })}>
          <p className={css({ fontSize: "0.6875rem", lineHeight: "1.2", fontWeight: "700", letterSpacing: "0.08em", color: "#6366f1", textTransform: "uppercase" })}>Trip</p>
          <p className={css({ marginTop: "0.125rem", fontWeight: "700", overflowWrap: "anywhere" })}>{trip.name}</p>
        </div>
        {DESKTOP.map((n) => <NavLink key={n.label} to={`${base}/${n.to}`} end={n.end} className={({ isActive }) => link(isActive, true)}><span aria-hidden className={css({ fontSize: "1.125rem" })}>{n.icon}</span>{n.label}</NavLink>)}
        <button onClick={() => nav(`${base}/expenses/new`)} disabled={readOnly} className={css({
  marginTop: "1rem",
  minHeight: "3rem",
  borderRadius: "0.75rem",
  backgroundImage: GRADIENT,
  boxShadow: SHADOW_BRAND,
  fontWeight: "700",
  color: "#fff",
  ...TRANSITION,
  "&:hover": { transform: "translateY(-1px)" },
  "&:disabled": { opacity: "0.5" }
})}>+ Add expense</button>
        <Footer sx={{ marginTop: "auto", paddingTop: "1rem" }} />
      </aside>

      <div className={css({ minWidth: "0", flex: "1" })}>
        {!online && <Banner>You're offline. Showing saved data — changes can't be saved until you're back online.</Banner>}
        {readOnly && <Banner tone="info">This trip is archived (read-only).</Banner>}
        <main className={css({ marginInline: "auto", maxWidth: "56rem", paddingBottom: "7.5rem", animation: "fadeUp 0.25s ease-out", "@media (min-width: 64rem)": { paddingBottom: "2.5rem" } })}><Outlet /></main>
      </div>

      {/* desktop right summary */}
      <aside className={css({
  display: "none",
  width: "20rem",
  flexShrink: "0",
  borderLeftStyle: "solid",
  borderLeftWidth: "1px",
  borderColor: "#e2e8f0",
  padding: "1rem",
  "@media (min-width: 80rem)": { display: "block" },
  ".dark &": { borderColor: "#1d293d" }
})}>
        <p className={css({
  marginBottom: "0.5rem",
  fontSize: "0.875rem",
  lineHeight: "1.4286",
  fontWeight: "600",
  letterSpacing: "0.025em",
  color: "#62748e",
  textTransform: "uppercase"
})}>Balances</p>
        <div className={css({ "& > :not(:last-child)": { marginBottom: "0.5rem" } })}>{overview.balances.map((b) => {
		const m = trip.members.find((x) => x.id === b.member_id);
		return <BalanceCard key={b.member_id} member={m} net={b.net_balance_minor} meId={me.id} fmt={fmt} to={`${base}/members/${m.id}`} />;
	})}</div>
      </aside>

      {/* mobile FAB + bottom nav */}
      {!onForm && !readOnly && <button onClick={() => nav(`${base}/expenses/new`)} aria-label="Add expense" className={css({
  position: "fixed",
  right: "1rem",
  bottom: "5.5rem",
  zIndex: "30",
  display: "grid",
  width: "4rem",
  height: "4rem",
  placeItems: "center",
  borderRadius: "9999px",
  backgroundImage: GRADIENT,
  fontSize: "2rem",
  lineHeight: "1",
  fontWeight: "300",
  color: "#fff",
  ...TRANSITION,
  "&:hover": { transform: "scale(1.06)" },
  "@media (min-width: 64rem)": { display: "none" },
  boxShadow: "0 10px 24px rgba(79, 70, 229, 0.5)"
})}>+</button>}
      {!onForm && <nav aria-label="Trip" className={css({
  paddingBottom: "max(env(safe-area-inset-bottom), 0px)",
  position: "fixed",
  insetInline: "0",
  bottom: "0",
  zIndex: "20",
  display: "flex",
  borderTopStyle: "solid",
  borderTopWidth: "1px",
  borderColor: "#e2e8f0",
  backgroundColor: "rgba(255, 255, 255, 0.88)",
  boxShadow: "0 -8px 24px rgba(15, 23, 42, 0.06)",
  ".dark &": { backgroundColor: "rgba(2, 6, 24, 0.88)", borderColor: "#1d293d" },
  backdropFilter: "blur(10px)",
  "@media (min-width: 64rem)": { display: "none" }
})}>
          {MOBILE.map((n) => <NavLink key={n.label} to={`${base}/${n.to}`} end={n.end} className={({ isActive }) => link(isActive, false)}>{({ isActive }) => <><span className={pill(isActive)} aria-hidden>{n.icon}</span>{n.label}</>}</NavLink>)}
        </nav>}
    </div>;
}
