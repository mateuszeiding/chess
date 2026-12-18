import { describe, expect, it } from "vitest";
import * as Fen from "../model/Fen";
import { position } from "../movement/testing";
import { LegalPosition } from "./LegalPosition";

/**
 * Perft: count every legal move sequence of a given length and compare with
 * published reference counts. Walks the tree through the referee (`analyze`
 * and `play`), so it proves the legal move filter end to end.
 */
function perft(p: LegalPosition, depth: number): number {
	const moves = p.analyze([]).legalMoves;
	if (depth === 1) {
		return moves.length;
	}
	return moves.reduce((sum, move) => sum + perft(p.play(move), depth - 1), 0);
}

function loaded(fen: string): LegalPosition {
	const result = LegalPosition.load(position(fen));
	if (!result.ok) {
		throw new Error(`Rejected test FEN "${fen}"`);
	}
	return result.value;
}

const CASES: [string, string, number[]][] = [
	["start position", Fen.INITIAL, [20, 400, 8902]],
	[
		"Kiwipete",
		"r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
		[48, 2039],
	],
	["position 3", "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", [14, 191, 2812]],
	[
		"position 4",
		"r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1",
		[6, 264],
	],
	[
		"position 5",
		"rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8",
		[44, 1486],
	],
];

describe("perft", () => {
	for (const [name, fen, counts] of CASES) {
		counts.forEach((expected, index) => {
			it(`${name}, depth ${index + 1}: ${expected}`, () => {
				expect(perft(loaded(fen), index + 1)).toBe(expected);
			});
		});
	}
});
