import { css } from "../css";
import { MemberAvatar } from "./MemberAvatar";
import { allocate, previewSplit } from "../utils/split";
import { bpToPlain, minorToPlain, parseAmount, parsePercent } from "../utils/money";
const TABS = [
	{
		id: "equal",
		label: "Equal"
	},
	{
		id: "exact",
		label: "Exact"
	},
	{
		id: "percentage",
		label: "Percent"
	},
	{
		id: "shares",
		label: "Shares"
	}
];
export function toRows(type, members, map) {
	return members.map((m) => {
		const r = map[m.id] ?? {
			included: false,
			text: ""
		};
		let value = 0;
		if (type === "exact") value = parseAmount(r.text) ?? 0;
		else if (type === "percentage") value = parsePercent(r.text) ?? 0;
		else if (type === "shares") value = /^\d+$/.test(r.text) ? Number(r.text) : 0;
		return {
			memberId: m.id,
			included: r.included,
			value
		};
	});
}
/** Re-seed the per-member inputs when the user switches split type, so they never start from a blank slate. */
export function reseed(newType, amountMinor, members, map) {
	const inc = members.filter((m) => map[m.id]?.included);
	const out = {};
	members.forEach((m) => out[m.id] = {
		included: !!map[m.id]?.included,
		text: ""
	});
	if (!inc.length) return out;
	if (newType === "exact" && amountMinor > 0) allocate(amountMinor, inc.map(() => 1)).forEach((v, i) => out[inc[i].id].text = minorToPlain(v));
	if (newType === "percentage") allocate(1e4, inc.map(() => 1)).forEach((v, i) => out[inc[i].id].text = bpToPlain(v));
	if (newType === "shares") inc.forEach((m) => out[m.id].text = "1");
	return out;
}
/**
 * Percentage mode: when every included member except one has a percentage, the last one is filled in with the
 * remainder (and kept in sync while the others are edited). `auto` marks a value the app filled, not the user.
 */
export function autoFillPercent(members, map) {
	const inc = members.filter((m) => map[m.id]?.included);
	const manual = inc.filter((m) => map[m.id].text !== "" && !map[m.id].auto);
	const open = inc.filter((m) => map[m.id].text === "" || map[m.id].auto);
	const out = { ...map };
	for (const m of members) if (!map[m.id]?.included && map[m.id]?.auto) out[m.id] = { ...map[m.id], text: "", auto: false };
	if (open.length === 1 && manual.length >= 1) {
		const used = manual.reduce((sum, m) => sum + (parsePercent(map[m.id].text) ?? 0), 0);
		const rest = 1e4 - used;
		out[open[0].id] = { ...map[open[0].id], text: rest >= 0 ? bpToPlain(rest) : "", auto: rest >= 0 };
	} else {
		for (const m of open) if (map[m.id].auto) out[m.id] = { ...map[m.id], text: "", auto: false };
	}
	return out;
}
export function SplitSelector({ members, meId, type, onType, map, onMap, amountMinor, fmt }) {
	const rows = toRows(type, members, map);
	const prev = previewSplit(amountMinor, type, rows, fmt);
	const set = (id, patch) => {
		const next = {
			...map,
			[id]: {
				...map[id] ?? {
					included: false,
					text: ""
				},
				...patch,
				...("text" in patch ? { auto: false } : {})
			}
		};
		onMap(type === "percentage" ? autoFillPercent(members, next) : next);
	};
	const allOn = members.every((m) => map[m.id]?.included);
	const suffix = type === "percentage" ? "%" : type === "shares" ? "sh" : "";
	const sum = rows.filter((r) => r.included).reduce((s, r) => s + r.value, 0);
	return <fieldset className={css({ minWidth: "0", maxWidth: "100%" })}>
      <legend className={css({
  marginBottom: "0.25rem",
  display: "flex",
  width: "100%",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "0.5rem",
  fontSize: "0.875rem",
  lineHeight: "1.4286",
  fontWeight: "500",
  color: "#45556c",
  ".dark &": { color: "#cad5e2" }
})}>
        <span>Split between</span>
        <button type="button" className={css({ flexShrink: "0", whiteSpace: "nowrap", color: "#4f46e5" })} onClick={() => {
		const all = Object.fromEntries(members.map((m) => [m.id, { ...map[m.id] ?? { text: "" }, included: !allOn }]));
		onMap(type === "percentage" ? autoFillPercent(members, all) : all);
	}}>
          {allOn ? "Clear all" : "Select all"}
        </button>
      </legend>
      <div role="tablist" aria-label="Split type" className={css({
  marginBottom: "0.75rem",
  display: "grid",
  gridTemplateColumns: "repeat(4,minmax(0,1fr))",
  borderRadius: "0.75rem",
  backgroundColor: "#f1f5f9",
  padding: "0.25rem",
  ".dark &": { backgroundColor: "#1d293d" }
})}>
        {TABS.map((t) => <button key={t.id} type="button" role="tab" aria-selected={type === t.id} onClick={() => {
		if (t.id !== type) {
			onMap(reseed(t.id, amountMinor, members, map));
			onType(t.id);
		}
	}} className={css({ minHeight: "2.5rem", borderRadius: "0.5rem", fontSize: "0.875rem", lineHeight: "1.4286", fontWeight: "600" }, type === t.id ? { backgroundColor: "#fff", boxShadow: "0 1px 3px 0 #0000001a, 0 1px 2px -1px #0000001a", ".dark &": { backgroundColor: "#314158" } } : { color: "#62748e" })}>{t.label}</button>)}
      </div>
      <ul className={css({ "& > :not(:last-child)": { marginBottom: "0.25rem" } })}>
        {members.map((m) => {
		const r = map[m.id] ?? {
			included: false,
			text: ""
		};
		const share = prev.shares[m.id];
		return <li key={m.id} className={css({
  display: "flex",
  flexWrap: "wrap",
  minHeight: "3rem",
  alignItems: "center",
  gap: "0.25rem 0.75rem",
  borderRadius: "0.75rem",
  paddingBlock: "0.25rem",
  paddingInline: "0.5rem",
  "&:hover": { backgroundColor: "#f8fafc" },
  ".dark &": { "&:hover": { backgroundColor: "#1d293d99" } }
})}>
              <input id={`sp-${m.id}`} type="checkbox" className={css({ width: "1.5rem", height: "1.5rem", accentColor: "#4f39f6" })} checked={r.included} onChange={(e) => set(m.id, { included: e.target.checked })} />
              <label htmlFor={`sp-${m.id}`} className={css({ display: "flex", minWidth: "0", flex: "1 1 7rem", alignItems: "center", gap: "0.5rem" })}>
                <MemberAvatar name={m.display_name} color={m.color} size={28} />
                <span className={css({ textOverflow: "ellipsis", whiteSpace: "nowrap", overflow: "hidden", fontWeight: "500" })}>{m.id === meId ? "You" : m.display_name}</span>
              </label>
              <div className={css({ display: "flex", alignItems: "center", gap: "0.5rem", marginLeft: "auto", maxWidth: "100%" })}>
              {type !== "equal" && <span className={css({
  display: "flex",
  width: "6.5rem",
  flexShrink: "0",
  alignItems: "center",
  borderRadius: "0.5rem",
  borderStyle: "solid",
  borderWidth: "1px",
  borderColor: "#cad5e2",
  paddingInline: "0.5rem",
  ".dark &": { borderColor: "#45556c" }
})}>
                  <input aria-label={`${m.display_name} ${type}`} inputMode={type === "shares" ? "numeric" : "decimal"} disabled={!r.included} value={r.text} placeholder="0" onChange={(e) => set(m.id, { text: e.target.value })} className={css({
  minHeight: "2.5rem",
  width: "100%",
  backgroundColor: "transparent",
  textAlign: "right",
  outlineStyle: "none",
  "&:disabled": { opacity: "0.4" }
})} />
                  {suffix && <span className={css({ marginLeft: "0.25rem", fontSize: "0.75rem", lineHeight: "1.3333", color: "#90a1b9" })}>{suffix}</span>}
                </span>}
              <span className={css({ minWidth: "4.5rem", textAlign: "right", overflowWrap: "anywhere", fontSize: "0.875rem", lineHeight: "1.4286", color: "#62748e", fontVariantNumeric: "tabular-nums" })}>{share !== undefined && r.included ? fmt(share) : ""}</span>
              </div>
            </li>;
	})}
      </ul>
      {type === "exact" && amountMinor > 0 && <p className={css({ marginTop: "0.5rem", fontSize: "0.875rem", lineHeight: "1.4286", color: sum === amountMinor ? "#009966" : "#62748e" })}>{fmt(sum)} of {fmt(amountMinor)} assigned{sum !== amountMinor ? ` · ${fmt(Math.abs(amountMinor - sum))} ${sum < amountMinor ? "left" : "over"}` : " ✓"}</p>}
      {type === "percentage" && <p className={css({ marginTop: "0.5rem", fontSize: "0.875rem", lineHeight: "1.4286", color: sum === 1e4 ? "#009966" : "#62748e" })}>{bpToPlain(sum)}% of 100%</p>}
      {prev.error && amountMinor > 0 && <p role="alert" className={css({ marginTop: "0.5rem", fontSize: "0.875rem", lineHeight: "1.4286", color: "#e7000b", ".dark &": { color: "#ff6467" } })}>{prev.error}</p>}
    </fieldset>;
}
