// Anonymous device identity. A signed token issued by the server is kept in localStorage.
// (Swap for real login later: only this file + the Authorization header care.)
const KEY = "tripsplit.token";
const PREFS = "tripsplit.prefs.";
export const getToken = () => {
	try {
		return localStorage.getItem(KEY);
	} catch {
		return null;
	}
};
export const setToken = (t) => {
	try {
		localStorage.setItem(KEY, t);
	} catch {}
};
export const clearToken = () => {
	try {
		localStorage.removeItem(KEY);
	} catch {}
	if ("caches" in window) caches.delete("tripsplit-api").catch(() => {});
};
export function loadPrefs(tripId, fallback) {
	try {
		return {
			...fallback,
			...JSON.parse(localStorage.getItem(PREFS + tripId) ?? "{}")
		};
	} catch {
		return fallback;
	}
}
export function savePrefs(tripId, value) {
	try {
		localStorage.setItem(PREFS + tripId, JSON.stringify(value));
	} catch {}
}
export const newKey = () => crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
