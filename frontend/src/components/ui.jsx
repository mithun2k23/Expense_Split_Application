import { css } from "../css";
import { BRAND, GRADIENT, SHADOW_BRAND, SHADOW_CARD, TRANSITION } from "../theme";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
const VARIANTS = {
	primary: {
		backgroundImage: GRADIENT, color: "#fff", boxShadow: SHADOW_BRAND,
		"&:hover": { transform: "translateY(-1px)", boxShadow: "0 10px 22px rgba(79, 70, 229, 0.42)" },
		"&:active": { transform: "translateY(0)" },
		"&:disabled": { opacity: "0.5", boxShadow: "none", transform: "none" },
	},
	secondary: {
		backgroundColor: "#fff", color: "#1d293d", boxShadow: "0 0 0 1px #dbe1ee, 0 1px 2px rgba(15, 23, 42, 0.05)",
		"&:hover": { backgroundColor: "#f5f7ff", boxShadow: "0 0 0 1px #a5b4fc, 0 1px 2px rgba(15, 23, 42, 0.05)" },
		".dark &": { backgroundColor: "#1d293d", color: "#f1f5f9", boxShadow: "0 0 0 1px #45556c", "&:hover": { backgroundColor: "#314158" } },
	},
	danger: {
		backgroundColor: "#e7000b", color: "#fff",
		"&:hover": { backgroundColor: "#c10007" },
		"&:disabled": { backgroundColor: "rgba(231, 0, 11, 0.5)" },
	},
	ghost: {
		color: "#4f46e5",
		"&:hover": { backgroundColor: "#eef2ff" },
		".dark &": { color: "#e0e7ff", "&:hover": { backgroundColor: "#1d293d" } },
	},
};
const BUTTON_BASE = {
	display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", borderRadius: "0.75rem", fontWeight: "600",
	...TRANSITION,
	"&:disabled": { cursor: "not-allowed" },
};
const BUTTON_SIZES = {
	sm: { minHeight: "2.25rem", paddingInline: "0.75rem", fontSize: "0.875rem", lineHeight: "1.4286" },
	md: { minHeight: "3rem", paddingInline: "1rem", fontSize: "1rem", lineHeight: "1.5" },
	lg: { minHeight: "3.5rem", paddingInline: "1.5rem", fontSize: "1.125rem", lineHeight: "1.5556" },
};

/** sx on Button / Spinner / Input / Select / Card is an extra style object merged over the defaults. */
export function Button({ variant = "primary", loading, sx, children, disabled, size = "md", ...rest }) {
	return (
		<button {...rest} disabled={disabled || loading} className={css(BUTTON_BASE, BUTTON_SIZES[size], VARIANTS[variant], sx)}>
			{loading && <Spinner />}{children}
		</button>
	);
}
export function Spinner({ sx }) {
	return <span aria-hidden className={css({
		display: "inline-block", width: "1rem", height: "1rem", animation: "spin 1s linear infinite", borderRadius: "9999px",
		borderStyle: "solid", borderWidth: "2px", borderColor: "currentColor", borderTopColor: "transparent",
	}, sx)} />;
}
export function Field({ label, hint, error, children }) {
	return <label className={css({ display: "block" })}>
      <span className={css({
  marginBottom: "0.25rem",
  display: "block",
  fontSize: "0.875rem",
  lineHeight: "1.4286",
  fontWeight: "500",
  color: "#45556c",
  ".dark &": { color: "#cad5e2" }
})}>{label}</span>
      {children}
      {hint && !error && <span className={css({ marginTop: "0.25rem", display: "block", fontSize: "0.75rem", lineHeight: "1.3333", color: "#62748e" })}>{hint}</span>}
      {error && <span role="alert" className={css({ marginTop: "0.25rem", display: "block", fontSize: "0.875rem", lineHeight: "1.4286", color: "#e7000b", ".dark &": { color: "#ff6467" } })}>{error}</span>}
    </label>;
}
const INPUT = {
	minHeight: "3rem", width: "100%", borderRadius: "0.875rem", borderStyle: "solid", borderWidth: "1px", borderColor: "#dbe1ee",
	backgroundColor: "#fff", paddingInline: "0.875rem", fontSize: "1rem", lineHeight: "1.5", ...TRANSITION,
	"&::placeholder": { color: "#90a1b9" },
	"&:hover": { borderColor: "#a5b4fc" },
	"&:focus": { outline: "none", borderColor: BRAND, boxShadow: "0 0 0 4px rgba(99, 102, 241, 0.18)" },
	".dark &": { borderColor: "#45556c", backgroundColor: "#0f172b" },
};
export function Input({ sx, ...props }) { return <input {...props} className={css(INPUT, sx)} />; }
export function Select({ sx, ...props }) { return <select {...props} className={css(INPUT, sx)} />; }

export function Card({ children, sx, as: Tag = "section" }) {
	return <Tag className={css({
		borderRadius: "1.25rem", backgroundColor: "#fff", padding: "1.125rem", boxShadow: SHADOW_CARD, borderStyle: "solid", borderWidth: "1px", borderColor: "#eef0f6",
		...TRANSITION,
		".dark &": { backgroundColor: "#0f172b", borderColor: "#1d293d", boxShadow: "0 1px 2px rgba(0, 0, 0, 0.3)" },
	}, sx)}>{children}</Tag>;
}
export function SectionTitle({ children, action }) {
	return <div className={css({ marginBottom: "0.625rem", display: "flex", alignItems: "center", justifyContent: "space-between" })}><h2 className={css({
		fontSize: "0.8125rem", lineHeight: "1.4286", fontWeight: "700", letterSpacing: "0.06em", color: "#64748b", textTransform: "uppercase",
		".dark &": { color: "#90a1b9" },
	})}>{children}</h2>{action}</div>;
}
export function Modal({ title, onClose, children }) {
	const ref = useRef(null);
	useEffect(() => {
		const prev = document.activeElement;
		ref.current?.querySelector("input,select,textarea,button[data-autofocus]")?.focus();
		const onKey = (e) => {
			if (e.key === "Escape") onClose();
		};
		document.addEventListener("keydown", onKey);
		document.body.style.overflow = "hidden";
		return () => {
			document.removeEventListener("keydown", onKey);
			document.body.style.overflow = "";
			prev?.focus?.();
		};
	}, [onClose]);
	return <div className={css({
  position: "fixed",
  inset: "0",
  zIndex: "50",
  display: "flex",
  alignItems: "flex-end",
  justifyContent: "center",
  backgroundColor: "rgba(15, 23, 42, 0.55)", backdropFilter: "blur(4px)", animation: "pop 0.16s ease-out",
  "@media (min-width: 40rem)": { alignItems: "center" }
})} onMouseDown={(e) => {
		if (e.target === e.currentTarget) onClose();
	}}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className={css({
  maxHeight: "92dvh",
  width: "100%",
  overflowY: "auto",
  borderTopLeftRadius: "1.75rem",
  borderTopRightRadius: "1.75rem", animation: "fadeUp 0.22s ease-out",
  backgroundColor: "#fff",
  padding: "1.25rem",
  "@media (min-width: 40rem)": { maxWidth: "28rem", borderRadius: "1.75rem" },
  ".dark &": { backgroundColor: "#0f172b" },
  boxShadow: "0 20px 25px -5px #0000001a, 0 8px 10px -6px #0000001a"
})}>
        <div className={css({ marginBottom: "1rem", display: "flex", alignItems: "center", justifyContent: "space-between" })}>
          <h2 className={css({ fontSize: "1.125rem", lineHeight: "1.5556", fontWeight: "700" })}>{title}</h2>
          <button onClick={onClose} aria-label="Close" className={css({
  display: "grid",
  width: "2.5rem",
  height: "2.5rem",
  placeItems: "center",
  borderRadius: "9999px",
  fontSize: "1.25rem",
  lineHeight: "1.4",
  color: "#62748e",
  "&:hover": { backgroundColor: "#f1f5f9" },
  ".dark &": { "&:hover": { backgroundColor: "#1d293d" } }
})}>×</button>
        </div>
        {children}
      </div>
    </div>;
}
export function ConfirmDialog({ title, message, confirmLabel = "Delete", onConfirm, onClose, danger = true, children }) {
	const [busy, setBusy] = useState(false);
	return <Modal title={title} onClose={onClose}>
      <p className={css({ marginBottom: "1rem", color: "#45556c", ".dark &": { color: "#cad5e2" } })}>{message}</p>
      {children}
      <div className={css({ marginTop: "1rem", display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "0.75rem" })}>
        <Button variant="secondary" onClick={onClose} data-autofocus>Cancel</Button>
        <Button variant={danger ? "danger" : "primary"} loading={busy} onClick={async () => {
		setBusy(true);
		try {
			await onConfirm();
		} finally {
			setBusy(false);
		}
	}}>{confirmLabel}</Button>
      </div>
    </Modal>;
}
export function EmptyState({ title, text, action, emoji = "🧾" }) {
	return <div className={css({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "0.5rem",
  paddingInline: "1rem",
  paddingBlock: "2.5rem",
  textAlign: "center"
})}>
      <div className={css({ fontSize: "2.25rem", lineHeight: "1.1111" })} aria-hidden>{emoji}</div>
      <p className={css({ fontSize: "1.125rem", lineHeight: "1.5556", fontWeight: "600" })}>{title}</p>
      {text && <p className={css({ maxWidth: "20rem", color: "#62748e" })}>{text}</p>}
      {action && <div className={css({ marginTop: "0.5rem" })}>{action}</div>}
    </div>;
}
export function LoadingState({ label = "Loading…" }) {
	return <div role="status" className={css({ display: "flex", alignItems: "center", justifyContent: "center", gap: "0.75rem", paddingBlock: "4rem", color: "#62748e" })}><Spinner sx={{ width: "1.5rem", height: "1.5rem" }} />{label}</div>;
}
export function ErrorState({ error, onRetry }) {
	const auth = error?.status === 401 || error?.status === 403;
	return <div className={css({
  marginInline: "auto",
  display: "flex",
  maxWidth: "24rem",
  flexDirection: "column",
  alignItems: "center",
  gap: "0.75rem",
  paddingInline: "1rem",
  paddingBlock: "4rem",
  textAlign: "center"
})} role="alert">
      <div className={css({ fontSize: "2.25rem", lineHeight: "1.1111" })} aria-hidden>{error?.code === "NETWORK" ? "📡" : "⚠️"}</div>
      <p className={css({ fontWeight: "600" })}>{error?.message ?? "Something went wrong."}</p>
      <div className={css({ display: "flex", gap: "0.5rem" })}>
        {!auth && onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}
        <Link to="/" className={css({
  display: "inline-flex",
  minHeight: "3rem",
  alignItems: "center",
  borderRadius: "0.75rem",
  paddingInline: "1rem",
  fontWeight: "600",
  color: "#4f46e5"
})}>Go to my trips</Link>
      </div>
    </div>;
}
const BANNER = {
	warn: { backgroundColor: "#fef3c6", color: "#7b3306", ".dark &": { backgroundColor: "rgba(123, 51, 6, 0.4)", color: "#fef3c6" } },
	info: { backgroundColor: "#eef2ff", color: "#4338ca", ".dark &": { backgroundColor: "#1d293d", color: "#e0e7ff" } },
};
/** Asks for the owner's admin password, then permanently erases an entry from history. */
export function ErasePrompt({ what, onErase, onClose }) {
	const [pw, setPw] = useState("");
	const [busy, setBusy] = useState(false);
	const [err, setErr] = useState("");
	async function submit(e) {
		e.preventDefault();
		if (!pw) return;
		setBusy(true);
		setErr("");
		try { await onErase(pw); } catch (x) { setErr(x?.message || "Couldn't erase."); setBusy(false); }
	}
	return <Modal title="Erase from history" onClose={onClose}>
		<form onSubmit={submit}>
			<p className={css({ marginBottom: "0.75rem", color: "#45556c", ".dark &": { color: "#cad5e2" } })}>This permanently removes {what} and its activity entries. It cannot be undone. Enter the admin password to continue.</p>
			<Field label="Admin password" error={err}><Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" /></Field>
			<div className={css({ marginTop: "1rem", display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: "0.75rem" })}>
				<Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
				<Button type="submit" variant="danger" loading={busy} disabled={!pw}>Erase</Button>
			</div>
		</form>
	</Modal>;
}

/** Small credit line shown on the landing page, trip list and sidebar. */
export function Footer({ sx }) {
	return <p className={css({ fontSize: "0.75rem", lineHeight: "1.3333", color: "#90a1b9", textAlign: "center" }, sx)}>Crafted by <b className={css({ fontWeight: "700", color: "#6366f1" })}>MS</b></p>;
}
export function Banner({ children, tone = "warn" }) {
	return <div role="status" className={css({ paddingInline: "1rem", paddingBlock: "0.5rem", textAlign: "center", fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "500" }, BANNER[tone])}>{children}</div>;
}
