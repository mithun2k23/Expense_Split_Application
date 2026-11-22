import { css } from "../css";
import { Select } from "./ui";
/** Payer picker. The current user is always labelled "You" and listed first. */
export function MemberSelector({ members, meId, value, onChange, label = "Paid by" }) {
	const ordered = [...members.filter((m) => m.id === meId), ...members.filter((m) => m.id !== meId)];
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
      <Select value={value} onChange={(e) => onChange(e.target.value)}>
        {ordered.map((m) => <option key={m.id} value={m.id}>{m.id === meId ? "You" : m.display_name}</option>)}
      </Select>
    </label>;
}
