import { describe, expect, it } from "vitest";
import * as Fen from "../../model/Fen";
import { position, targets } from "../../testing/position";
import { legalMoves } from "./legalMoves";

function movesOf(fen: string) {
	return legalMoves(position(fen));
}

describe("legalMoves", () => {
	it("allows the 20 moves of the initial position", () => {
		expect(movesOf(Fen.INITIAL)).toHaveLength(20);
	});

	it("keeps a pinned piece in place", () => {
		const moves = movesOf("4k3/4r3/8/8/8/8/4N3/4K3 w - - 0 1");
		expect(moves.every((move) => move.from.name === "e1")).toBe(true);
		expect(targets(moves)).toEqual(["d1", "d2", "f1", "f2"]);
	});

	it("does not let the king step into an attack", () => {
		expect(targets(movesOf("4k3/8/8/8/8/8/r7/4K3 w - - 0 1"))).toEqual([
			"d1",
			"f1",
		]);
	});

	it("only allows moves that end a check, never castling", () => {
		const moves = movesOf("4k3/8/8/8/8/8/8/r3K2R w K - 0 1");
		expect(targets(moves)).toEqual(["d2", "e2", "f2"]);
		expect(moves.some((move) => move.kind === "castling")).toBe(false);
	});

	it("forbids en passant that opens the own king along the rank", () => {
		const moves = movesOf("8/8/8/KPp4r/8/8/8/4k3 w - c6 0 1");
		expect(moves.some((move) => move.kind === "en-passant")).toBe(false);
	});
});
