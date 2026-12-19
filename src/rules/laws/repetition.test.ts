import { describe, expect, it } from "vitest";
import * as Fen from "../../model/Fen";
import { generateMoves } from "../../movement/movement";
import { position } from "../../testing/position";
import { occurrences, repetitionKey } from "./repetition";

function key(fen: string): string {
	return repetitionKey(position(fen), []);
}

describe("occurrences", () => {
	it("counts the current position once with an empty history", () => {
		expect(occurrences("a", [])).toBe(1);
	});

	it("adds every equal key in the history", () => {
		expect(occurrences("a", ["a", "b", "a"])).toBe(3);
	});

	it("ignores other keys", () => {
		expect(occurrences("c", ["a"])).toBe(1);
	});
});

describe("repetitionKey", () => {
	it("ignores the move counters", () => {
		expect(
			key("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 5 9"),
		).toBe(key(Fen.INITIAL));
	});

	it("differs when only the side to move differs", () => {
		expect(key("4k3/8/8/8/8/8/8/4K3 b - - 0 1")).not.toBe(
			key("4k3/8/8/8/8/8/8/4K3 w - - 0 1"),
		);
	});

	it("differs when only the castling rights differ", () => {
		expect(key("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1")).not.toBe(
			key("r3k2r/8/8/8/8/8/8/R3K2R w Kkq - 0 1"),
		);
	});

	describe("en passant", () => {
		const withSquare = position("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1");
		const without = position("4k3/8/8/3pP3/8/8/8/4K3 w - - 0 1");
		const keyWithout = () => repetitionKey(without, generateMoves(without));

		it("counts the square when an en passant capture is legal", () => {
			expect(repetitionKey(withSquare, generateMoves(withSquare))).not.toBe(
				keyWithout(),
			);
		});

		it("ignores the square when no en passant capture is legal", () => {
			const moves = generateMoves(withSquare).filter(
				(move) => move.kind !== "en-passant",
			);
			expect(repetitionKey(withSquare, moves)).toBe(keyWithout());
		});
	});
});
