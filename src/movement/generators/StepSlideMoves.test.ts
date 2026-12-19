import { describe, expect, it } from "vitest";
import * as Fen from "../../model/Fen";
import { Piece } from "../../model/Piece";
import { Square } from "../../model/Square";
import { position, targets } from "../../testing/position";
import { ALL_DIRECTIONS, DIAGONAL, KNIGHT_JUMPS, STRAIGHT } from "./directions";
import { SlideMoves } from "./SlideMoves";
import { StepMoves } from "./StepMoves";

const sq = Square.from;
const knight = new StepMoves(KNIGHT_JUMPS);
const king = new StepMoves(ALL_DIRECTIONS);
const rook = new SlideMoves(STRAIGHT);
const bishop = new SlideMoves(DIAGONAL);

describe("StepMoves", () => {
	it("gives the knight's quiet moves from the start", () => {
		const moves = knight.generate(position(Fen.INITIAL), sq("b1"));

		expect(targets(moves)).toEqual(["a3", "c3"]);
		expect(moves.every((m) => m.kind === "quiet")).toBe(true);
	});

	it("captures enemy pieces", () => {
		const moves = knight.generate(
			position("4k3/8/3p4/8/4N3/8/8/4K3 w - - 0 1"),
			sq("e4"),
		);

		expect(moves).toHaveLength(8);
		expect(moves.find((m) => m.to === sq("d6"))).toEqual({
			kind: "capture",
			from: sq("e4"),
			to: sq("d6"),
			piece: Piece.of("white", "knight"),
			captured: Piece.of("black", "pawn"),
		});
	});

	it("does not step onto own pieces or off the board", () => {
		const moves = king.generate(
			position("4k3/8/8/8/8/8/3P4/4K3 w - - 0 1"),
			sq("e1"),
		);

		expect(targets(moves)).toEqual(["d1", "e2", "f1", "f2"]);
	});
});

describe("SlideMoves", () => {
	it("slides until the first enemy piece, which it captures", () => {
		const moves = rook.generate(
			position("4k3/8/8/p7/8/8/8/R3K3 w - - 0 1"),
			sq("a1"),
		);

		expect(targets(moves)).toEqual(["a2", "a3", "a4", "a5", "b1", "c1", "d1"]);
		expect(moves.find((m) => m.to === sq("a5"))?.kind).toBe("capture");
	});

	it("gives nothing when boxed in by own pieces", () => {
		expect(bishop.generate(position(Fen.INITIAL), sq("c1"))).toEqual([]);
	});
});

describe("any generator", () => {
	it.each([
		["an empty square", "e4"],
		["a piece of the side not to move", "b8"],
	] as const)("gives nothing on %s", (_, name) => {
		const start = position(Fen.INITIAL);

		expect(knight.generate(start, sq(name))).toEqual([]);
		expect(rook.generate(start, sq(name))).toEqual([]);
	});
});
