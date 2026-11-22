// All money is an integer number of minor units (paise). No floating point anywhere.
const SYMBOLS = {
	INR: "₹",
	USD: "$",
	EUR: "€",
	GBP: "£"
};
/** "720" | "720.5" | "₹1,200.50" -> 72000 | 72050 | 120050. Returns null when invalid. */
export function parseAmount(input) {
	const m = /^\s*[^\d.\-]*\s*(\d[\d,]*)?(?:\.(\d{0,2}))?\s*$/.exec(input);
	if (!m || m[1] === undefined && !m[2]) return null;
	const whole = Number((m[1] ?? "0").replace(/,/g, ""));
	const frac = Number((m[2] ?? "").padEnd(2, "0") || "0");
	const minor = whole * 100 + frac;
	return Number.isSafeInteger(minor) && minor <= 1e11 ? minor : null;
}
/** "33.33" -> 3333 basis points (percent with up to 2 decimals). */
export function parsePercent(input) {
	const m = /^\s*(\d{1,3})?(?:\.(\d{0,2}))?\s*%?\s*$/.exec(input);
	if (!m || m[1] === undefined && !m[2]) return null;
	return Number(m[1] ?? "0") * 100 + Number((m[2] ?? "").padEnd(2, "0") || "0");
}
function groupIndian(n) {
	if (n.length <= 3) return n;
	let head = n.slice(0, -3);
	const tail = n.slice(-3);
	const parts = [];
	while (head.length > 2) {
		parts.unshift(head.slice(-2));
		head = head.slice(0, -2);
	}
	if (head) parts.unshift(head);
	return parts.join(",") + "," + tail;
}
export function formatMinor(minor, currency = "INR", opts = {}) {
	const abs = Math.abs(minor);
	const whole = Math.floor(abs / 100);
	const frac = abs % 100;
	const ws = String(whole);
	const grouped = currency === "INR" ? groupIndian(ws) : ws.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
	const sign = minor < 0 ? "-" : opts.signed && minor > 0 ? "+" : "";
	const symbol = SYMBOLS[currency] ?? currency + " ";
	const f = opts.trimZero && frac === 0 ? "" : "." + String(frac).padStart(2, "0");
	return `${sign}${symbol}${grouped}${f}`;
}
/** Plain decimal text for inputs / UPI urls: 47503 -> "475.03" */
export function minorToPlain(minor) {
	const abs = Math.abs(minor);
	const s = `${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
	return (minor < 0 ? "-" : "") + s.replace(/\.00$/, "");
}
export function bpToPlain(bp) {
	return `${Math.floor(bp / 100)}.${String(bp % 100).padStart(2, "0")}`.replace(/\.?0+$/, "") || "0";
}
