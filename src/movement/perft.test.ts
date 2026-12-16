import { describe, expect, it } from "vitest";
import * as Fen from "../model/Fen";
import type { Position } from "../model/Position";
import type { Move } from "./Move";
import { applyMove, generateMoves, isAttacked } from "./movement";
import { position } from "./testing";

/**
 * Perft: count every move sequence of a given length and compare with
 * published reference counts. Legality (own king not left in check) is the
 * rules layer's job, so this test filters it itself.
 */
function legalMoves(p: Position): Move[] {
	return generateMoves(p).filter((move) => {
		const next = applyMove(p, move);
		return !isAttacked(next, next.kingOf(p.sideToMove), next.sideToMove);
	});
}

function perft(p: Position, depth: number): number {
	if (depth === 0) {
		return 1;
	}
	const moves = legalMoves(p);
	if (depth === 1) {
		return moves.length;
	}
	return moves.reduce(
		(sum, move) => sum + perft(applyMove(p, move), depth - 1),
		0,
	);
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
				expect(perft(position(fen), index + 1)).toBe(expected);
			});
		});
	}
});
