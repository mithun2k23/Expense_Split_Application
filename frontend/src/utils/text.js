export const todayISO = () => {
	const d = new Date();
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const addDays = (iso, n) => {
	const d = new Date(iso + "T00:00:00");
	d.setDate(d.getDate() + n);
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const shortDate = (iso) => new Date(iso + "T00:00:00").toLocaleDateString("en-IN", {
	day: "numeric",
	month: "short"
});
export const longDate = (iso) => new Date(iso + "T00:00:00").toLocaleDateString("en-IN", {
	day: "numeric",
	month: "long",
	year: "numeric"
});
export const dateTime = (iso) => new Date(iso).toLocaleString("en-IN", {
	day: "numeric",
	month: "short",
	hour: "numeric",
	minute: "2-digit"
});
export const tripDates = (s, e) => s && e ? `${shortDate(s)} – ${longDate(e)}` : s ? longDate(s) : e ? longDate(e) : "";
/** Natural-language debt: "You owe Guru ₹475.03" / "Svnit owes you ₹583.33" / "Archana owes Svnit ₹107.53" */
export function describeDebt(s, meId, fmt) {
	const amt = fmt(s.amount_minor);
	if (s.from_member === meId) return `You owe ${s.to_name} ${amt}`;
	if (s.to_member === meId) return `${s.from_name} owes you ${amt}`;
	return `${s.from_name} owes ${s.to_name} ${amt}`;
}
export function describeBalance(net, fmt) {
	if (net > 0) return {
		text: `You are owed ${fmt(net)}`,
		tone: "pos"
	};
	if (net < 0) return {
		text: `You owe ${fmt(-net)}`,
		tone: "neg"
	};
	return {
		text: "You're all settled up",
		tone: "zero"
	};
}
export const toneStyle = (t) => t === "pos" ? { color: "#009966", ".dark &": { color: "#00d492" } } : t === "neg" ? { color: "#e7000b", ".dark &": { color: "#ff6467" } } : { color: "#62748e" };
export function upiLink(upiId, name, minor, note) {
	const amt = `${Math.floor(minor / 100)}.${String(minor % 100).padStart(2, "0")}`;
	return `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(name)}&am=${amt}&cu=INR&tn=${encodeURIComponent(note)}`;
}
export function parseJoinInput(input) {
	const t = input.trim();
	if (!t) return null;
	const m = /\/join\/([A-Za-z0-9_-]+)/.exec(t);
	const token = m ? m[1] : t;
	return /^[A-Za-z0-9_-]{6,}$/.test(token) ? token : null;
}
