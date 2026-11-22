import { css } from "../css";
import { useId } from "react";
import { parseAmount } from "../utils/money";
const SYMBOL = {
	INR: "₹",
	USD: "$",
	EUR: "€",
	GBP: "£"
};
/** Text-based amount input. Holds the raw string; callers convert with parseAmount (integer minor units). */
export function CurrencyInput({ value, onChange, currency = "INR", big, label, error, autoFocus }) {
	const id = useId();
	return <div>
      {label && <label htmlFor={id} className={css({
  marginBottom: "0.25rem",
  display: "block",
  fontSize: "0.875rem",
  lineHeight: "1.4286",
  fontWeight: "500",
  color: "#45556c",
  ".dark &": { color: "#cad5e2" }
})}>{label}</label>}
      <div className={css({ display: "flex", alignItems: "center", borderRadius: "0.75rem", borderStyle: "solid", borderWidth: "1px", backgroundColor: "#fff", paddingInline: "0.75rem", ".dark &": { backgroundColor: "#0f172b" } }, error ? { borderColor: "#fb2c36" } : { borderColor: "#cad5e2", ".dark &": { borderColor: "#45556c" } })}>
        <span className={css(big ? { fontSize: "1.875rem", lineHeight: "1.2" } : { fontSize: "1.125rem", lineHeight: "1.5556" }, { marginRight: "0.25rem", fontWeight: "600", color: "#90a1b9" })}>{SYMBOL[currency] ?? currency}</span>
        <input id={id} inputMode="decimal" autoComplete="off" autoFocus={autoFocus} placeholder="0" value={value} onChange={(e) => {
		const v = e.target.value;
		if (v === "" || /^[\d,]*\.?\d{0,2}$/.test(v.replace(/^[^\d.]+/, ""))) onChange(v);
	}} aria-invalid={!!error} className={css({ width: "100%", backgroundColor: "transparent", outlineStyle: "none" }, big ? { minHeight: "4rem", fontSize: "2.25rem", lineHeight: "1.1111", fontWeight: "700" } : { minHeight: "3rem", fontSize: "1rem", lineHeight: "1.5" })} />
      </div>
      {error && <p role="alert" className={css({ marginTop: "0.25rem", fontSize: "0.875rem", lineHeight: "1.4286", color: "#e7000b", ".dark &": { color: "#ff6467" } })}>{error}</p>}
    </div>;
}
export const amountToMinor = (s) => parseAmount(s);
