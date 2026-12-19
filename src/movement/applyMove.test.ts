import { describe, expect, it } from "vitest";
import * as Fen from "../model/Fen";
import { type Color, Piece, type PieceType } from "../model/Piece";
import { InvalidPositionError } from "../model/Position";
import { Square, type SquareName } from "../model/Square";
import { position } from "../testing/position";
import type { Move } from "./Move";
import { applyMove } from "./movement";

const sq = Square.from;
const p = (color: Color, type: PieceType) => Piece.of(color, type);

function fenAfter(fen: string, move: Move): string {
	return Fen.stringify(applyMove(position(fen), move));
}

function quiet(from: SquareName, to: SquareName, piece: Piece): Move {
	return { kind: "quiet", from: sq(from), to: sq(to), piece };
}

const CASTLE_START = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";

describe("applyMove", () => {
	it("moves a piece, passes the turn and counts the halfmove", () => {
		expect(fenAfter(Fen.INITIAL, quiet("b1", "c3", p("white", "knight")))).toBe(
			"rnbqkbnr/pppppppp/8/8/8/2N5/PPPPPPPP/R1BQKBNR b KQkq - 1 1",
		);
	});

	it("sets no en passant square when no enemy pawn could capture", () => {
		const move: Move = {
			kind: "double-step",
			from: sq("e2"),
			to: sq("e4"),
			piece: p("white", "pawn"),
		};

		expect(fenAfter(Fen.INITIAL, move)).toBe(
			"rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
		);
	});

	it("sets the en passant square next to an enemy pawn", () => {
		const move: Move = {
			kind: "double-step",
			from: sq("e2"),
			to: sq("e4"),
			piece: p("white", "pawn"),
		};

		expect(fenAfter("4k3/8/8/8/3p4/8/4P3/4K3 w - - 0 1", move)).toBe(
			"4k3/8/8/8/3pP3/8/8/4K3 b - e3 0 1",
		);
	});

	it("removes the pawn captured en passant and counts Black's full move", () => {
		const move: Move = {
			kind: "en-passant",
			from: sq("d4"),
			to: sq("e3"),
			piece: p("black", "pawn"),
			capturedOn: sq("e4"),
		};

		expect(fenAfter("4k3/8/8/8/3pP3/8/8/4K3 b - e3 0 1", move)).toBe(
			"4k3/8/8/8/8/4p3/8/4K3 w - - 0 2",
		);
	});

	it("resets the halfmove clock on a capture", () => {
		const move: Move = {
			kind: "capture",
			from: sq("e4"),
			to: sq("d5"),
			piece: p("white", "pawn"),
			captured: p("black", "pawn"),
		};

		expect(fenAfter("4k3/8/8/3p4/4P3/8/8/4K3 w - - 7 10", move)).toBe(
			"4k3/8/8/3P4/8/8/8/4K3 b - - 0 10",
		);
	});

	it.each([
		["kingside", "g1", "r3k2r/8/8/8/8/8/8/R4RK1 b kq - 1 1"],
		["queenside", "c1", "r3k2r/8/8/8/8/8/8/2KR3R b kq - 1 1"],
	] as const)("castles %s", (side, to, expected) => {
		const move: Move = {
			kind: "castling",
			from: sq("e1"),
			to: sq(to),
			color: "white",
			side,
		};

		expect(fenAfter(CASTLE_START, move)).toBe(expected);
	});

	it.each([
		["kingside", "g8", "r4rk1/8/8/8/8/8/8/R3K2R w KQ - 1 2"],
		["queenside", "c8", "2kr3r/8/8/8/8/8/8/R3K2R w KQ - 1 2"],
	] as const)("castles %s for Black", (side, to, expected) => {
		const move: Move = {
			kind: "castling",
			from: sq("e8"),
			to: sq(to),
			color: "black",
			side,
		};

		expect(fenAfter(CASTLE_START.replace(" w ", " b "), move)).toBe(expected);
	});

	it("takes both sides' castling rights when a rook captures a rook in the corner", () => {
		const move: Move = {
			kind: "capture",
			from: sq("a8"),
			to: sq("a1"),
			piece: p("black", "rook"),
			captured: p("white", "rook"),
		};

		expect(fenAfter(CASTLE_START.replace(" w ", " b "), move)).toBe(
			"4k2r/8/8/8/8/8/8/r3K2R w Kk - 0 2",
		);
	});

	it("loses one castling right when a rook leaves its corner", () => {
		expect(fenAfter(CASTLE_START, quiet("h1", "h2", p("white", "rook")))).toBe(
			"r3k2r/8/8/8/8/8/7R/R3K3 b Qkq - 1 1",
		);
	});

	it("loses both castling rights when the king moves", () => {
		expect(fenAfter(CASTLE_START, quiet("e1", "e2", p("white", "king")))).toBe(
			"r3k2r/8/8/8/8/8/4K3/R6R b kq - 1 1",
		);
	});

	it("takes the opponent's castling right when capturing a rook in its corner", () => {
		const move: Move = {
			kind: "capture",
			from: sq("h1"),
			to: sq("h8"),
			piece: p("white", "rook"),
			captured: p("black", "rook"),
		};

		expect(fenAfter("r3k2r/8/8/8/8/8/8/4K2R w Kkq - 0 1", move)).toBe(
			"r3k2R/8/8/8/8/8/8/4K3 b q - 0 1",
		);
	});

	it("promotes the pawn", () => {
		const move: Move = {
			kind: "promotion",
			from: sq("a7"),
			to: sq("a8"),
			piece: p("white", "pawn"),
			promoteTo: "knight",
			captured: null,
		};

		expect(fenAfter("4k3/P7/8/8/8/8/8/4K3 w - - 0 1", move)).toBe(
			"N3k3/8/8/8/8/8/8/4K3 b - - 0 1",
		);
	});

	it("promotes with a capture in the corner and takes the castling right", () => {
		const move: Move = {
			kind: "promotion",
			from: sq("b7"),
			to: sq("a8"),
			piece: p("white", "pawn"),
			promoteTo: "queen",
			captured: p("black", "rook"),
		};

		expect(fenAfter("r3k2r/1P6/8/8/8/8/8/4K3 w kq - 5 9", move)).toBe(
			"Q3k2r/8/8/8/8/8/8/4K3 b k - 0 9",
		);
	});

	it("throws when a king is captured (precondition broken)", () => {
		const move: Move = {
			kind: "capture",
			from: sq("d1"),
			to: sq("d8"),
			piece: p("white", "rook"),
			captured: p("black", "king"),
		};

		expect(() =>
			applyMove(position("3k4/8/8/8/8/8/8/3RK3 w - - 0 1"), move),
		).toThrow(InvalidPositionError);
	});
});
