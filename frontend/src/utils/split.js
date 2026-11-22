export function allocate(amountMinor, weights) {
	const total = weights.reduce((a, b) => a + b, 0);
	if (total <= 0) return weights.map(() => 0);
	const A = BigInt(amountMinor);
	const T = BigInt(total);
	const base = weights.map((w) => Number(A * BigInt(w) / T));
	const rem = weights.map((w) => Number(A * BigInt(w) % T));
	let left = amountMinor - base.reduce((a, b) => a + b, 0);
	const order = weights.map((_, i) => i).sort((a, b) => rem[b] - rem[a] || a - b);
	for (const i of order) {
		if (left <= 0) break;
		base[i] += 1;
		left -= 1;
	}
	return base;
}
export function previewSplit(amountMinor, type, rows, fmt) {
	const active = rows.filter((r) => r.included && (type === "equal" || r.value > 0));
	if (!amountMinor || amountMinor <= 0) return {
		shares: {},
		error: null
	};
	if (active.length === 0) return {
		shares: {},
		error: "Please select at least one participant."
	};
	const ids = active.map((r) => r.memberId);
	if (type === "equal") return {
		shares: Object.fromEntries(ids.map((id, i) => [id, allocate(amountMinor, active.map(() => 1))[i]])),
		error: null
	};
	if (type === "shares") {
		const a = allocate(amountMinor, active.map((r) => r.value));
		return {
			shares: Object.fromEntries(ids.map((id, i) => [id, a[i]])),
			error: null
		};
	}
	if (type === "percentage") {
		const sum = active.reduce((s, r) => s + r.value, 0);
		if (sum !== 1e4) return {
			shares: {},
			error: `Percentages must add up to 100% (now ${(sum / 100).toFixed(2).replace(/\.?0+$/, "")}%).`
		};
		const a = allocate(amountMinor, active.map((r) => r.value));
		return {
			shares: Object.fromEntries(ids.map((id, i) => [id, a[i]])),
			error: null
		};
	}
	const sum = active.reduce((s, r) => s + r.value, 0);
	if (sum !== amountMinor) return {
		shares: {},
		error: `Split amounts must add up to ${fmt(amountMinor)}.`
	};
	return {
		shares: Object.fromEntries(active.map((r) => [r.memberId, r.value])),
		error: null
	};
}
