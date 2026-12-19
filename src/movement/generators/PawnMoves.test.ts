import { describe, expect, it } from "vitest";
import * as Fen from "../../model/Fen";
import { Piece } from "../../model/Piece";
import { Square } from "../../model/Square";
import { position, targets } from "../../testing/position";
import { PawnMoves } from "./PawnMoves";

const sq = Square.from;
const pawns = new PawnMoves();

describe("PawnMoves", () => {
	it("steps one or two squares from the start rank", () => {
		const moves = pawns.generate(position(Fen.INITIAL), sq("e2"));

		expect(moves.map((m) => [m.kind, m.to.name])).toEqual(
			expect.arrayContaining([
				["quiet", "e3"],
				["double-step", "e4"],
			]),
		);
		expect(moves).toHaveLength(2);
	});

	it("moves black pawns down the board", () => {
		const afterE4 = position(
			"rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
		);
		const moves = pawns.generate(afterE4, sq("e7"));

		expect(moves.map((m) => [m.kind, m.to.name])).toEqual(
			expect.arrayContaining([
				["quiet", "e6"],
				["double-step", "e5"],
			]),
		);
		expect(moves).toHaveLength(2);
	});

	it("cannot step through an occupied square", () => {
		const blockedOnE3 = position("4k3/8/8/8/8/4n3/4P3/4K3 w - - 0 1");
		const blockedOnE4 = position("4k3/8/8/8/4n3/8/4P3/4K3 w - - 0 1");

		expect(pawns.generate(blockedOnE3, sq("e2"))).toEqual([]);
		expect(targets(pawns.generate(blockedOnE4, sq("e2")))).toEqual(["e3"]);
	});

	it("captures diagonally forward", () => {
		const moves = pawns.generate(
			position("4k3/8/8/3n1b2/4P3/8/8/4K3 w - - 0 1"),
			sq("e4"),
		);

		expect(
			moves
				.filter((m) => m.kind === "capture")
				.map((m) => m.to.name)
				.sort(),
		).toEqual(["d5", "f5"]);
	});

	it("captures en passant", () => {
		const moves = pawns.generate(
			position("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1"),
			sq("e5"),
		);

		expect(moves).toContainEqual({
			kind: "en-passant",
			from: sq("e5"),
			to: sq("d6"),
			piece: Piece.of("white", "pawn"),
			capturedOn: sq("d5"),
		});
	});

	it("promotes to each of four pieces", () => {
		const moves = pawns.generate(
			position("4k3/P7/8/8/8/8/8/4K3 w - - 0 1"),
			sq("a7"),
		);

		expect(moves).toHaveLength(4);
		expect(
			moves.every((m) => m.kind === "promotion" && m.to === sq("a8")),
		).toBe(true);
		expect(
			moves.map((m) => (m.kind === "promotion" ? m.promoteTo : null)).sort(),
		).toEqual(["bishop", "knight", "queen", "rook"]);
		expect(
			moves.every((m) => m.kind === "promotion" && m.captured === null),
		).toBe(true);
	});

	it("promotes only by capturing when blocked in front", () => {
		const moves = pawns.generate(
			position("nr2k3/P7/8/8/8/8/8/4K3 w - - 0 1"),
			sq("a7"),
		);

		expect(moves).toHaveLength(4);
		for (const move of moves) {
			expect(move).toMatchObject({
				kind: "promotion",
				to: sq("b8"),
				captured: Piece.of("black", "rook"),
			});
		}
	});
});
