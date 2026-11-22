import { createContext, useContext, useEffect } from "react";
import { api } from "../services/api";
import { useAsync } from "./useAsync";
import { ErrorState, LoadingState } from "../components/ui";
const Ctx = createContext(null);
export const useTrip = () => {
	const c = useContext(Ctx);
	if (!c) throw new Error("useTrip outside TripProvider");
	return c;
};
import { formatMinor } from "../utils/money";
export function TripProvider({ tripId, children }) {
	const { data, error, loading, reload } = useAsync(() => api.get(`/api/trips/${tripId}`), [tripId]);
	useEffect(() => {
		const onFocus = () => {
			if (document.visibilityState === "visible") reload();
		};
		document.addEventListener("visibilitychange", onFocus);
		return () => document.removeEventListener("visibilitychange", onFocus);
	}, [reload]);
	if (!data) return loading ? <LoadingState label="Opening trip…" /> : <ErrorState error={error} onRetry={reload} />;
	const me = data.trip.members.find((m) => m.id === data.trip.me);
	const value = {
		trip: data.trip,
		overview: data.overview,
		me,
		reload: async () => {
			await reload();
		},
		readOnly: data.trip.status === "archived",
		fmt: (n, o) => formatMinor(n, data.trip.currency, o)
	};
	return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
