import { describe, expect, it } from "vitest";
import * as Fen from "./Fen";
import { Position } from "./Position";

/** Replaces one of the six FEN fields of the starting position. */
function initialWith(index: number, value: string): string {
	const fields = Fen.INITIAL.split(" ");
	fields[index] = value;
	return fields.join(" ");
}

function errorOf(text: string): Fen.FenError {
	const result = Fen.parse(text);
	if (result.ok) {
		throw new Error(`Expected "${text}" to be rejected`);
	}
	return result.error;
}

describe("Fen", () => {
	it("writes the starting position as INITIAL", () => {
		expect(Fen.stringify(Position.initial())).toBe(Fen.INITIAL);
	});

	it.each([
		Fen.INITIAL,
		"rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2",
		"4k3/8/8/8/8/8/8/4K3 b - - 12 40",
		"r3k2r/8/8/8/8/8/8/R3K2R w Kq - 0 1",
	])("round-trips %s", (text) => {
		const result = Fen.parse(text);

		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(Fen.stringify(result.value)).toBe(text);
		}
	});

	it("ignores leading and trailing whitespace", () => {
		expect(Fen.parse(`  ${Fen.INITIAL}  `).ok).toBe(true);
	});

	describe("rejects malformed text", () => {
		it.each<[string, string, Fen.FenError]>([
			[
				"four fields",
				"rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -",
				{ code: "wrong-field-count", found: 4 },
			],
			[
				"two spaces between fields",
				Fen.INITIAL.replace(" w", "  w"),
				{ code: "wrong-field-count", found: 7 },
			],
			[
				"seven ranks",
				initialWith(0, "rnbqkbnr/pppppppp/8/8/8/PPPPPPPP/RNBQKBNR"),
				{ code: "wrong-rank-count", found: 7 },
			],
			[
				"a short rank",
				initialWith(0, "rnbqkbnr/ppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR"),
				{ code: "wrong-rank-width", rank: 7, width: 7 },
			],
			[
				"a long rank",
				initialWith(0, "rnbqkbnr/pppppppp/9/8/8/8/PPPPPPPP/RNBQKBNR"),
				{ code: "unknown-piece", char: "9" },
			],
			[
				"an unknown letter",
				initialWith(0, "rnbqkbnr/ppppxppp/8/8/8/8/PPPPPPPP/RNBQKBNR"),
				{ code: "unknown-piece", char: "x" },
			],
			[
				"an upper-case side to move",
				initialWith(1, "W"),
				{ code: "invalid-side-to-move", found: "W" },
			],
			[
				"castling out of order",
				initialWith(2, "kqKQ"),
				{ code: "invalid-castling", found: "kqKQ" },
			],
			[
				"repeated castling",
				initialWith(2, "KK"),
				{ code: "invalid-castling", found: "KK" },
			],
			[
				"unknown castling",
				initialWith(2, "X"),
				{ code: "invalid-castling", found: "X" },
			],
			[
				"en passant on rank 4",
				initialWith(3, "e4"),
				{ code: "invalid-en-passant", found: "e4" },
			],
			[
				"en passant off the board",
				initialWith(3, "z3"),
				{ code: "invalid-en-passant", found: "z3" },
			],
			[
				"a negative halfmove clock",
				initialWith(4, "-1"),
				{ code: "invalid-halfmove-clock", found: "-1" },
			],
			[
				"a fractional fullmove number",
				initialWith(5, "1.5"),
				{ code: "invalid-fullmove-number", found: "1.5" },
			],
		])("%s", (_, text, expected) => {
			expect(errorOf(text)).toEqual(expected);
		});
	});

	describe("rejects well-formed text describing an impossible position", () => {
		it.each<[string, string, string[]]>([
			["no white king", "4k3/8/8/8/8/8/8/8 w - - 0 1", ["king-count"]],
			[
				"en passant e3 with White to move",
				initialWith(3, "e3"),
				["invalid-en-passant-square"],
			],
			["fullmove number 0", initialWith(5, "0"), ["invalid-fullmove-number"]],
			[
				"a fullmove number beyond the safe integer range",
				initialWith(5, "9007199254740993"),
				["invalid-fullmove-number"],
			],
			[
				"a halfmove clock written as 1e21 when stringified",
				initialWith(4, "1000000000000000000000"),
				["invalid-halfmove-clock"],
			],
		])("%s", (_, text, expectedCodes) => {
			const error = errorOf(text);

			expect(error.code).toBe("invalid-position");
			if (error.code === "invalid-position") {
				expect(error.violations.map((v) => v.code)).toEqual(expectedCodes);
			}
		});
	});
});
