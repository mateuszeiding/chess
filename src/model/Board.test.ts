import { describe, expect, it } from "vitest";
import { Board } from "./Board";
import { Piece } from "./Piece";
import { Square } from "./Square";

const e1 = Square.from("e1");
const whiteKing = Piece.of("white", "king");
const whiteQueen = Piece.of("white", "queen");

describe("Board", () => {
	it("starts empty", () => {
		expect(Board.empty().get(e1)).toBeNull();
		expect([...Board.empty().pieces()]).toEqual([]);
	});

	it("with returns a new board and leaves the old one unchanged", () => {
		const before = Board.empty();
		const after = before.with(e1, whiteKing);

		expect(after.get(e1)).toBe(whiteKing);
		expect(before.get(e1)).toBeNull();
	});

	it("with replaces the piece on an occupied square", () => {
		const board = Board.empty().with(e1, whiteKing).with(e1, whiteQueen);

		expect(board.get(e1)).toBe(whiteQueen);
		expect([...board.pieces()]).toEqual([[e1, whiteQueen]]);
	});

	it("without empties a square and leaves the old board unchanged", () => {
		const before = Board.empty().with(e1, whiteKing);

		expect(before.without(e1).get(e1)).toBeNull();
		expect(before.get(e1)).toBe(whiteKing);
	});
});
