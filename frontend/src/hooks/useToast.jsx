import { css } from "../css";
import { createContext, useCallback, useContext, useState } from "react";
const Ctx = createContext(() => {});
export const useToast = () => useContext(Ctx);
export function ToastProvider({ children }) {
	const [items, setItems] = useState([]);
	const push = useCallback((text, kind = "success") => {
		const id = Date.now() + Math.random();
		setItems((s) => [...s, {
			id,
			kind,
			text
		}]);
		setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), kind === "error" ? 6e3 : 3e3);
	}, []);
	return <Ctx.Provider value={push}>
      {children}
      <div className={css({
  pointerEvents: "none",
  position: "fixed",
  insetInline: "0",
  bottom: "6rem",
  zIndex: "60",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "0.5rem",
  paddingInline: "1rem",
  "@media (min-width: 64rem)": { bottom: "1.5rem" }
})} role="status" aria-live="polite">
        {items.map((t) => <div key={t.id} className={css({ pointerEvents: "auto", maxWidth: "28rem", borderRadius: "0.75rem", paddingInline: "1rem", paddingBlock: "0.75rem", fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "500", boxShadow: "0 10px 15px -3px #0000001a, 0 4px 6px -4px #0000001a", color: "#fff", backgroundColor: t.kind === "error" ? "#e7000b" : t.kind === "info" ? "#314158" : "#009966" })}>
            {t.text}
          </div>)}
      </div>
    </Ctx.Provider>;
}
