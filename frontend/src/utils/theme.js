export const getTheme = () => {
	try {
		return localStorage.getItem("tripsplit.theme.pref") ?? "system";
	} catch {
		return "system";
	}
};
export function applyTheme(t) {
	try {
		localStorage.setItem("tripsplit.theme.pref", t);
		if (t === "system") localStorage.removeItem("tripsplit.theme");
		else localStorage.setItem("tripsplit.theme", t);
	} catch {}
	const dark = t === "dark" || t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches;
	document.documentElement.classList.toggle("dark", dark);
}
