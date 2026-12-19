import { describe, expect, it } from "vitest";
import * as Fen from "../model/Fen";
import { Piece } from "../model/Piece";
import { Square } from "../model/Square";
import type { Move } from "../movement/Move";
import { applyMove } from "../movement/movement";
import { legalPosition } from "../testing/legalPosition";
import { position } from "../testing/position";
import { IllegalMoveError, LegalPosition } from "./LegalPosition";

const FOOLS_MATE =
	"rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3";

describe("LegalPosition.initial", () => {
	it("is the start position", () => {
		expect(Fen.stringify(LegalPosition.initial().position)).toBe(Fen.INITIAL);
	});
});

describe("LegalPosition.load", () => {
	it("accepts the initial position", () => {
		expect(LegalPosition.load(position(Fen.INITIAL)).ok).toBe(true);
	});

	it("rejects a position where the side not to move is in check", () => {
		expect(
			LegalPosition.load(position("3k4/8/8/8/8/8/8/3RK3 w - - 0 1")),
		).toEqual({ ok: false, error: { code: "opponent-in-check" } });
	});

	it("accepts a position that is already checkmate", () => {
		expect(LegalPosition.load(position(FOOLS_MATE)).ok).toBe(true);
	});
});

describe("LegalPosition.play", () => {
	it("gives the position applyMove gives", () => {
		const start = LegalPosition.initial();
		const move: Move = {
			kind: "double-step",
			from: Square.from("e2"),
			to: Square.from("e4"),
			piece: Piece.of("white", "pawn"),
		};

		expect(Fen.stringify(start.play(move).position)).toBe(
			Fen.stringify(applyMove(start.position, move)),
		);
	});

	it("throws for a pseudo-legal move that leaves the king in check", () => {
		const pinned = legalPosition("4k3/4r3/8/8/8/8/4N3/4K3 w - - 0 1");
		const move: Move = {
			kind: "quiet",
			from: Square.from("e2"),
			to: Square.from("c3"),
			piece: Piece.of("white", "knight"),
		};

		expect(() => pinned.play(move)).toThrow(IllegalMoveError);
	});

	it("throws for a move with the right squares and the wrong kind", () => {
		const move: Move = {
			kind: "quiet",
			from: Square.from("e2"),
			to: Square.from("e4"),
			piece: Piece.of("white", "pawn"),
		};

		expect(() => LegalPosition.initial().play(move)).toThrow(IllegalMoveError);
	});

	it.each([
		["queen", "Q"],
		["knight", "N"],
	] as const)("tells promotions apart by piece (%s)", (promoteTo, letter) => {
		const before = legalPosition("4k3/P7/8/8/8/8/8/4K3 w - - 0 1");
		const move: Move = {
			kind: "promotion",
			from: Square.from("a7"),
			to: Square.from("a8"),
			piece: Piece.of("white", "pawn"),
			promoteTo,
			captured: null,
		};

		expect(Fen.stringify(before.play(move).position)).toBe(
			`${letter}3k3/8/8/8/8/8/8/4K3 b - - 0 1`,
		);
	});
});

describe("LegalPosition.canWin", () => {
	it("is true only for a side with more than its king", () => {
		const queen = legalPosition("4k3/8/8/8/8/8/8/Q3K3 w - - 0 1");
		expect(queen.canWin("white")).toBe(true);
		expect(queen.canWin("black")).toBe(false);
	});
});
