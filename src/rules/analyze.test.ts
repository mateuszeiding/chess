import { describe, expect, it } from "vitest";
import { legalPosition } from "../testing/legalPosition";
import { LegalPosition } from "./LegalPosition";

const FOOLS_MATE = "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq -";
const SHUFFLE = ["g1f3", "g8f6", "f3g1", "f6g8"];

/** Plays `moves` ("g1f3" style); returns the final position and its history. */
function playLine(start: LegalPosition, moves: readonly string[]) {
	const history: LegalPosition[] = [];
	let current = start;
	for (const name of moves) {
		const move = current
			.analyze([])
			.legalMoves.find((m) => m.from.name + m.to.name === name);
		if (move === undefined) {
			throw new Error(`No legal move ${name}`);
		}
		history.push(current);
		current = current.play(move);
	}
	return { current, history };
}

function shuffles(times: number): string[] {
	return Array.from({ length: times }, () => SHUFFLE).flat();
}

describe("analyze", () => {
	it("reports the initial position as ongoing with 20 moves", () => {
		const analysis = LegalPosition.initial().analyze([]);
		expect(analysis.legalMoves).toHaveLength(20);
		expect(analysis.inCheck).toBe(false);
		expect(analysis.outcome).toEqual({ kind: "ongoing" });
		expect(analysis.claimableDraw).toBeNull();
	});

	it("reports checkmate with the winner", () => {
		const analysis = legalPosition(`${FOOLS_MATE} 1 3`).analyze([]);
		expect(analysis.outcome).toEqual({ kind: "checkmate", winner: "black" });
		expect(analysis.inCheck).toBe(true);
		expect(analysis.legalMoves).toEqual([]);
	});

	it("lets checkmate win over the seventy-five-move rule", () => {
		expect(legalPosition(`${FOOLS_MATE} 150 80`).analyze([]).outcome).toEqual({
			kind: "checkmate",
			winner: "black",
		});
	});

	it("lets a mating move win when it also reaches the limit", () => {
		const start = legalPosition("7k/8/6K1/8/8/8/8/R7 w - - 149 90");
		const { current, history } = playLine(start, ["a1a8"]);
		expect(current.position.halfmoveClock).toBe(150);
		expect(current.analyze(history).outcome).toEqual({
			kind: "checkmate",
			winner: "white",
		});
	});

	it("reports stalemate", () => {
		const analysis = legalPosition("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1").analyze(
			[],
		);
		expect(analysis.outcome).toEqual({ kind: "draw", reason: "stalemate" });
		expect(analysis.inCheck).toBe(false);
	});

	it("reports insufficient material and still lists moves", () => {
		const analysis = legalPosition("4k3/8/8/8/8/8/8/4K3 w - - 0 1").analyze([]);
		expect(analysis.outcome).toEqual({
			kind: "draw",
			reason: "insufficient-material",
		});
		expect(analysis.legalMoves.length).toBeGreaterThan(0);
	});

	describe("move counters", () => {
		const withClock = (clock: number) =>
			legalPosition(`4k3/8/8/8/8/8/4P3/4K3 w - - ${clock} 80`).analyze([]);

		it("ends the game at 150 halfmoves", () => {
			expect(withClock(150).outcome).toEqual({
				kind: "draw",
				reason: "seventy-five-move-rule",
			});
		});

		it("offers a claim at 100 halfmoves", () => {
			expect(withClock(100).outcome).toEqual({ kind: "ongoing" });
			expect(withClock(100).claimableDraw).toBe("fifty-move-rule");
		});

		it("offers nothing at 99 halfmoves", () => {
			expect(withClock(99).claimableDraw).toBeNull();
		});
	});

	describe("repetition", () => {
		it("offers nothing after the second occurrence", () => {
			const { current, history } = playLine(
				LegalPosition.initial(),
				shuffles(1),
			);
			expect(current.analyze(history).claimableDraw).toBeNull();
		});

		it("offers a claim after the third occurrence", () => {
			const { current, history } = playLine(
				LegalPosition.initial(),
				shuffles(2),
			);
			expect(current.analyze(history).claimableDraw).toBe(
				"threefold-repetition",
			);
		});

		it("ends the game after the fifth occurrence", () => {
			const { current, history } = playLine(
				LegalPosition.initial(),
				shuffles(4),
			);
			expect(current.analyze(history).outcome).toEqual({
				kind: "draw",
				reason: "fivefold-repetition",
			});
		});

		it("prefers threefold repetition when both draws can be claimed", () => {
			const start = legalPosition(
				"rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 100 60",
			);
			const { current, history } = playLine(start, shuffles(2));
			expect(current.analyze(history).claimableDraw).toBe(
				"threefold-repetition",
			);
		});

		it("ignores an en passant square no pawn can legally use", () => {
			const without = legalPosition("8/8/8/KPp4r/8/8/8/4k3 w - - 0 1");
			const pinned = legalPosition("8/8/8/KPp4r/8/8/8/4k3 w - c6 0 1");
			expect(pinned.analyze([without, without]).claimableDraw).toBe(
				"threefold-repetition",
			);
		});
	});
});
