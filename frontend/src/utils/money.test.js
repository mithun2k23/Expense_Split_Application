import { describe, expect, it } from "vitest";
import { bpToPlain, formatMinor, minorToPlain, parseAmount, parsePercent } from "./money";
import { allocate, previewSplit } from "./split";
describe("money", () => {
	it("parses without floats", () => {
		expect(parseAmount("720")).toBe(72e3);
		expect(parseAmount("720.5")).toBe(72050);
		expect(parseAmount("₹720.50")).toBe(72050);
		expect(parseAmount("₹1,200.05")).toBe(120005);
		expect(parseAmount("0.07")).toBe(7);
		expect(parseAmount("19.99")).toBe(1999);
		expect(parseAmount("")).toBeNull();
		expect(parseAmount("abc")).toBeNull();
		expect(parseAmount("1.234")).toBeNull();
	});
	it("formats", () => {
		expect(formatMinor(72e3)).toBe("₹720.00");
		expect(formatMinor(12345678)).toBe("₹1,23,456.78");
		expect(formatMinor(-10753)).toBe("-₹107.53");
		expect(formatMinor(58333, "INR", { signed: true })).toBe("+₹583.33");
		expect(formatMinor(150800, "INR", { trimZero: true })).toBe("₹1,508");
		expect(minorToPlain(47503)).toBe("475.03");
		expect(minorToPlain(72e3)).toBe("720");
		expect(bpToPlain(3333)).toBe("33.33");
		expect(bpToPlain(2e3)).toBe("20");
		expect(parsePercent("33.33")).toBe(3333);
		expect(parsePercent("20")).toBe(2e3);
	});
});
describe("split preview", () => {
	const fmt = (n) => formatMinor(n);
	it("never loses money", () => {
		expect(allocate(1e4, [
			1,
			1,
			1
		])).toEqual([
			3334,
			3333,
			3333
		]);
		expect(allocate(1, [
			1,
			1,
			1
		])).toEqual([
			1,
			0,
			0
		]);
		expect(allocate(10001, [
			3333,
			3333,
			3334
		]).reduce((a, b) => a + b, 0)).toBe(10001);
	});
	it("validates", () => {
		const rows = [{
			memberId: "a",
			included: true,
			value: 2e3
		}, {
			memberId: "b",
			included: true,
			value: 3e3
		}];
		expect(previewSplit(1e4, "exact", rows, fmt).error).toBe("Split amounts must add up to ₹100.00.");
		expect(previewSplit(1e4, "percentage", rows, fmt).error).toMatch(/100%/);
		expect(previewSplit(1e4, "equal", [], fmt).error).toMatch(/at least one/);
		expect(previewSplit(1e4, "shares", [{
			memberId: "a",
			included: true,
			value: 1
		}, {
			memberId: "b",
			included: true,
			value: 3
		}], fmt).shares).toEqual({
			a: 2500,
			b: 7500
		});
	});
});
