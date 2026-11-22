import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../services/api";
/** Load data on mount / when deps change, with loading + error state and manual reload. */
export function useAsync(fn, deps) {
	const [data, setData] = useState(null);
	const [error, setError] = useState(null);
	const [loading, setLoading] = useState(true);
	const seq = useRef(0);
	const run = useCallback(async () => {
		const id = ++seq.current;
		setLoading(true);
		try {
			const d = await fn();
			if (id === seq.current) {
				setData(d);
				setError(null);
			}
		} catch (e) {
			if (id === seq.current) setError(e instanceof ApiError ? e : new ApiError("ERROR", "Something went wrong.", 0));
		} finally {
			if (id === seq.current) setLoading(false);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, deps);
	useEffect(() => {
		run();
	}, [run]);
	return {
		data,
		error,
		loading,
		reload: run,
		setData
	};
}
