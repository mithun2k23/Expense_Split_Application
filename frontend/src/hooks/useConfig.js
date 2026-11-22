import { useEffect, useState } from "react";
import { api } from "../services/api";
const DEFAULT = {
	app_name: "TripSplit",
	upi_enabled: true,
	purge_enabled: false,
	categories: [
		"Food",
		"Transport",
		"Accommodation",
		"Tickets",
		"Shopping",
		"Activities",
		"Groceries",
		"Drinks",
		"Other"
	],
	payment_methods: [
		"Cash",
		"UPI",
		"Bank Transfer",
		"Other"
	],
	colors: [
		"#ef4444",
		"#f97316",
		"#eab308",
		"#22c55e",
		"#14b8a6",
		"#0ea5e9",
		"#6366f1",
		"#a855f7",
		"#ec4899",
		"#64748b"
	]
};
let cached = null;
export function useConfig() {
	const [cfg, setCfg] = useState(cached ?? DEFAULT);
	useEffect(() => {
		if (!cached) api.get("/api/config").then((c) => {
			cached = c;
			setCfg(c);
		}).catch(() => {});
	}, []);
	return cfg;
}
