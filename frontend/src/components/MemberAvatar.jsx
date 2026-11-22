import { css } from "../css";
export function MemberAvatar({ name, color, size = 36 }) {
	const initial = (name.trim()[0] ?? "?").toUpperCase();
	return <span aria-hidden className={css({ display: "inline-grid", flexShrink: "0", placeItems: "center", borderRadius: "9999px", fontWeight: "700", color: "#fff" })} style={{
		width: size,
		height: size,
		background: color,
		fontSize: size * .42
	}}>
      {initial}
    </span>;
}
