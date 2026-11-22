import { describe, expect, it } from "vitest";
import { autoFillPercent } from "./SplitSelector";

const members = [{ id: "a" }, { id: "b" }, { id: "c" }];
const row = (included, text = "", auto = false) => ({ included, text, auto });

describe("autoFillPercent", () => {
	it("fills the middle one when the first and last are set", () => {
		const out = autoFillPercent(members, { a: row(true, "30"), b: row(true), c: row(true, "20") });
		expect(out.b).toMatchObject({ text: "50", auto: true });
	});
	it("fills the last one when the first two are set", () => {
		const out = autoFillPercent(members, { a: row(true, "33.33"), b: row(true, "33.33"), c: row(true) });
		expect(out.c.text).toBe("33.34");
	});
	it("fills the first one when the last two are set", () => {
		const out = autoFillPercent(members, { a: row(true), b: row(true, "25"), c: row(true, "25") });
		expect(out.a.text).toBe("50");
	});
	it("keeps the filled value in sync when another is edited", () => {
		const first = autoFillPercent(members, { a: row(true, "30"), b: row(true), c: row(true, "20") });
		const edited = autoFillPercent(members, { ...first, a: row(true, "40") });
		expect(edited.b.text).toBe("40");
	});
	it("does nothing while two or more are still empty, and ignores excluded members", () => {
		expect(autoFillPercent(members, { a: row(true, "30"), b: row(true), c: row(true) }).b.text).toBe("");
		const out = autoFillPercent(members, { a: row(true, "60"), b: row(true), c: row(false) });
		expect(out.b.text).toBe("40");
		expect(out.c.text).toBe("");
	});
	it("does not fill a negative remainder", () => {
		const out = autoFillPercent(members, { a: row(true, "70"), b: row(true, "50"), c: row(true) });
		expect(out.c).toMatchObject({ text: "", auto: false });
	});
});
