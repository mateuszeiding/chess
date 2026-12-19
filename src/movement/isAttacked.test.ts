import { describe, expect, it } from "vitest";
import type { Color } from "../model/Piece";
import { Square, type SquareName } from "../model/Square";
import { position } from "../testing/position";
import { isAttacked } from "./movement";

function attacked(fen: string, by: Color): SquareName[] {
	const p = position(fen);
	return Square.all
		.filter((square) => isAttacked(p, square, by))
		.map((square) => square.name);
}

describe("isAttacked", () => {
	it("pawns attack diagonally forward only", () => {
		const p = position("4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1");

		expect(isAttacked(p, Square.from("d5"), "white")).toBe(true);
		expect(isAttacked(p, Square.from("f5"), "white")).toBe(true);
		expect(isAttacked(p, Square.from("e5"), "white")).toBe(false);
		expect(isAttacked(p, Square.from("e4"), "black")).toBe(true);
		expect(isAttacked(p, Square.from("c4"), "black")).toBe(true);
		expect(isAttacked(p, Square.from("d4"), "black")).toBe(false);
	});

	it("a knight attacks its jump squares", () => {
		expect(attacked("k7/8/8/8/3N4/8/8/7K w - - 0 1", "white")).toEqual(
			expect.arrayContaining(["b3", "b5", "c2", "c6", "e2", "e6", "f3", "f5"]),
		);
		expect(attacked("k7/8/8/8/3N4/8/8/7K w - - 0 1", "white")).not.toContain(
			"d5",
		);
	});

	it("a king attacks its neighbours", () => {
		expect(attacked("k7/8/8/8/8/8/8/7K w - - 0 1", "white").sort()).toEqual([
			"g1",
			"g2",
			"h2",
		]);
	});

	it("sliding pieces attack up to and including the first piece", () => {
		const fen = "k7/8/8/R3p3/8/8/8/B6K w - - 0 1";

		expect(attacked(fen, "white")).toEqual(
			expect.arrayContaining(["a8", "a1", "e5", "b2", "d4"]),
		);
		expect(attacked(fen, "white")).not.toContain("f5");
		expect(attacked(fen, "white")).not.toContain("f6");
	});

	it("a queen attacks along lines and diagonals", () => {
		const fen = "k7/8/8/8/3Q4/8/8/7K w - - 0 1";

		expect(attacked(fen, "white")).toEqual(
			expect.arrayContaining(["d8", "d1", "a4", "h4", "a1", "h8", "a7", "g1"]),
		);
	});

	it("counts the square of a defended own piece", () => {
		const p = position("k7/8/8/8/P7/8/8/R6K w - - 0 1");

		expect(isAttacked(p, Square.from("a4"), "white")).toBe(true);
		expect(isAttacked(p, Square.from("b5"), "white")).toBe(true);
		expect(isAttacked(p, Square.from("a5"), "white")).toBe(false);
	});

	it("does not count en passant", () => {
		const p = position("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1");

		expect(isAttacked(p, Square.from("d5"), "white")).toBe(false);
	});
});
