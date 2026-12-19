import { describe, expect, it } from "vitest";
import { INITIAL } from "../model/Fen";
import { Square } from "../model/Square";
import type { Move } from "../movement/Move";
import { IllegalMoveError, type LegalPosition } from "../rules/LegalPosition";
import { gameFrom } from "../testing/game";
import * as San from "./San";

const TWO_KNIGHTS = "4k3/8/8/8/8/5N2/8/1N2K3 w - - 0 1";
const THREE_QUEENS = "1k6/8/8/8/4Q2Q/8/8/K6Q w - - 0 1";
const PINNED_KNIGHT = "4k3/8/8/8/1b6/8/3N4/4K1N1 w - - 0 1";
const CASTLING = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";
const PROMOTION = "4k3/P7/8/8/8/8/8/4K3 w - - 0 1";
const PROMOTION_CAPTURE = "1r2k3/P7/8/8/8/8/8/4K3 w - - 0 1";
const BEFORE_MATE =
	"rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2";
const MANY_MOVES =
	"r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1";

const at = (fen: string): LegalPosition => gameFrom(fen).start;
const legalMoves = (before: LegalPosition) => before.analyze([]).legalMoves;

/** The legal move named like "e2e4" or "a7a8queen". */
function legalMove(before: LegalPosition, name: string): Move {
	const move = legalMoves(before).find(
		(m) =>
			m.from.name + m.to.name + (m.kind === "promotion" ? m.promoteTo : "") ===
			name,
	);
	if (move === undefined) {
		throw new Error(`No legal move ${name}`);
	}
	return move;
}

describe("stringify", () => {
	it.each([
		[INITIAL, "e2e4", "e4"],
		[INITIAL, "g1f3", "Nf3"],
		["4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1", "e4d5", "exd5"],
		["4k3/8/8/3p4/8/2N5/8/4K3 w - - 0 1", "c3d5", "Nxd5"],
		["4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1", "e5d6", "exd6"],
		[TWO_KNIGHTS, "b1d2", "Nbd2"],
		["4k3/8/8/R7/8/8/8/R3K3 w - - 0 1", "a1a3", "R1a3"],
		[THREE_QUEENS, "h4e1", "Qh4e1"],
		[THREE_QUEENS, "e4e1", "Qee1"],
		[THREE_QUEENS, "h1e1", "Q1e1"],
		[PINNED_KNIGHT, "g1f3", "Nf3"],
		[CASTLING, "e1g1", "O-O"],
		[CASTLING, "e1c1", "O-O-O"],
		[PROMOTION, "a7a8queen", "a8=Q+"],
		[PROMOTION, "a7a8knight", "a8=N"],
		[PROMOTION_CAPTURE, "a7b8rook", "axb8=R+"],
		[BEFORE_MATE, "d8h4", "Qh4#"],
		["7k/8/8/8/8/8/5Q2/K7 w - - 0 1", "f2f7", "Qf7"],
	])("%s: %s is %s", (fen, name, san) => {
		const before = at(fen);
		const move = legalMove(before, name);
		expect(San.stringify(before, move)).toBe(san);
		expect(San.stringify(before, move, before.play(move))).toBe(san);
	});

	it("throws for an illegal move", () => {
		const before = at(INITIAL);
		const move = { ...legalMove(before, "e2e4"), to: Square.from("e5") };
		expect(() => San.stringify(before, move)).toThrow(IllegalMoveError);
	});
});

describe("parse", () => {
	it.each([
		INITIAL,
		MANY_MOVES,
		THREE_QUEENS,
		PROMOTION_CAPTURE,
	])("reads back everything stringify writes: %s", (fen) => {
		const before = at(fen);
		const moves = legalMoves(before);
		const texts = moves.map((move) => San.stringify(before, move));
		expect(new Set(texts).size).toBe(moves.length);
		texts.forEach((text, i) => {
			const read = San.parse(before, text);
			expect(read.ok && read.value, text).toBe(moves[i]);
		});
	});

	it.each([
		[INITIAL, "Nf3+", "Nf3"],
		[INITIAL, "Nf3!?", "Nf3"],
		[INITIAL, "Ng1f3", "Nf3"],
		[INITIAL, "Ngf3", "Nf3"],
		[CASTLING, "0-0", "O-O"],
		[CASTLING, "0-0-0", "O-O-O"],
		[CASTLING, "O–O–O", "O-O-O"],
		[CASTLING, "0–0", "O-O"],
		[PROMOTION, "a8Q", "a8=Q+"],
		[PROMOTION, "a8=Q", "a8=Q+"],
		[PROMOTION, "a8Q+!", "a8=Q+"],
		[PINNED_KNIGHT, "Ngf3", "Nf3"],
		[BEFORE_MATE, "Qh4", "Qh4#"],
	])("%s: accepts %s as %s", (fen, text, san) => {
		const before = at(fen);
		const read = San.parse(before, text);
		expect(read.ok && San.stringify(before, read.value)).toBe(san);
	});

	it("does not guess between two pieces", () => {
		expect(San.parse(at(TWO_KNIGHTS), "Nd2")).toEqual({
			ok: false,
			error: { code: "ambiguous-move" },
		});
	});

	it.each([
		[INITIAL, "Nf6"],
		[INITIAL, "nf3"],
		[INITIAL, "Pe4"],
		[INITIAL, "--"],
		[INITIAL, "hello"],
		[INITIAL, ""],
		[INITIAL, "+"],
		[PROMOTION, "a8"],
	])("%s: rejects %j", (fen, text) => {
		expect(San.parse(at(fen), text)).toEqual({
			ok: false,
			error: { code: "illegal-move" },
		});
	});
});
