import { describe, expect, it } from "vitest";
import { Square } from "./Square";

describe("Square", () => {
	it("interns squares", () => {
		expect(Square.from("e4")).toBe(Square.at(4, 3));
		expect(Square.parse("e4")).toBe(Square.from("e4"));
	});

	it("maps indices to names", () => {
		expect(Square.at(0, 0).name).toBe("a1");
		expect(Square.at(7, 7).name).toBe("h8");
		expect(Square.from("e4")).toMatchObject({ file: 4, rank: 3 });
	});

	it("lists all 64 squares a1, b1, ..., h8", () => {
		expect(Square.all).toHaveLength(64);
		expect(Square.all[0]).toBe(Square.from("a1"));
		expect(Square.all[8]).toBe(Square.from("a2"));
		expect(Square.all[63]).toBe(Square.from("h8"));
	});

	it("offsets within the board and returns null off it", () => {
		expect(Square.from("e4").offset(1, 2)).toBe(Square.from("f6"));
		expect(Square.from("h8").offset(1, 0)).toBeNull();
		expect(Square.from("a1").offset(0, -1)).toBeNull();
	});

	it.each([
		[-1, 0],
		[8, 0],
		[0, 8],
		[1.5, 0],
	])("throws on invalid indices (%d, %d)", (file, rank) => {
		expect(() => Square.at(file, rank)).toThrow();
	});

	it.each([
		"",
		"e",
		"e9",
		"i1",
		"E4",
		"e44",
		" e4",
	])("parses %j as null", (text) => {
		expect(Square.parse(text)).toBeNull();
	});
});
