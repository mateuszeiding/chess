import { describe, expect, it } from "vitest";
import * as Fen from "../model/Fen";
import { position } from "../testing/position";
import { generateMoves } from "./movement";

describe("generateMoves", () => {
	it("finds the 20 opening moves", () => {
		const moves = generateMoves(position(Fen.INITIAL));

		expect(moves).toHaveLength(20);
		expect(moves.filter((m) => m.kind === "castling")).toEqual([]);
	});

	it("only moves pieces of the side to move", () => {
		const moves = generateMoves(
			position("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"),
		);

		expect(moves).toHaveLength(20);
		expect(
			moves.every((m) => m.kind === "castling" || m.piece.color === "black"),
		).toBe(true);
	});

	it("includes castling", () => {
		const moves = generateMoves(
			position("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1"),
		);

		expect(
			moves
				.filter((m) => m.kind === "castling")
				.map((m) => m.to.name)
				.sort(),
		).toEqual(["c1", "g1"]);
	});
});
