import { clearToken, getToken } from "./session";
const BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "";
export class ApiError extends Error {
	code;
	status;
	constructor(code, message, status) {
		super(message);
		this.code = code;
		this.status = status;
	}
}
async function request(method, path, body, extraHeaders = {}, raw = false) {
	const headers = { ...extraHeaders };
	const token = getToken();
	if (token) headers.Authorization = `Bearer ${token}`;
	if (body !== undefined) headers["Content-Type"] = "application/json";
	let res;
	try {
		res = await fetch(BASE + path, {
			method,
			headers,
			body: body === undefined ? undefined : JSON.stringify(body)
		});
	} catch {
		throw new ApiError("NETWORK", "You appear to be offline. Please check your connection and try again.", 0);
	}
	if (!res.ok) {
		let code = "ERROR", message = "Something went wrong. Please try again.";
		try {
			const j = await res.json();
			code = j.error?.code ?? code;
			message = j.error?.message ?? message;
		} catch {}
		if (code === "OFFLINE") message = "You're offline. Showing nothing saved for this screen yet.";
		if (res.status === 401 && code === "SESSION_INVALID") clearToken();
		throw new ApiError(code, message, res.status);
	}
	if (res.status === 204) return undefined;
	if (raw) return await res.blob();
	const ct = res.headers.get("content-type") ?? "";
	return ct.includes("json") ? await res.json() : await res.text();
}
export const api = {
	get: (p) => request("GET", p),
	post: (p, b, h) => request("POST", p, b ?? {}, h),
	put: (p, b) => request("PUT", p, b),
	patch: (p, b) => request("PATCH", p, b),
	del: (p) => request("DELETE", p),
	blob: (p) => request("GET", p, undefined, {}, true)
};
export async function download(path, filename) {
	const blob = await api.blob(path);
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = filename;
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 5e3);
}
