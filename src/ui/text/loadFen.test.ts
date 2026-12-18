import { describe, expect, it } from "vitest";
import * as Fen from "../../model/Fen";
import { loadFen } from "./loadFen";

describe("loadFen", () => {
	it("gives the position described by a valid text", () => {
		const result = loadFen(Fen.INITIAL);
		expect(result.ok && Fen.stringify(result.value.position)).toBe(Fen.INITIAL);
	});

	it.each([
		["", "Expected 6 fields separated by single spaces, found 1"],
		["8/8 w", "Expected 6 fields separated by single spaces, found 2"],
		["4k3/8/8/8/8/8/4K3 w - - 0 1", "Expected 8 ranks, found 7"],
		[
			"4k4/8/8/8/8/8/8/4K3 w - - 0 1",
			"Rank 8 describes 9 squares instead of 8",
		],
		["4x3/8/8/8/8/8/8/4K3 w - - 0 1", 'Unknown piece "x"'],
		[
			"4k3/8/8/8/8/8/8/4K3 x - - 0 1",
			'Side to move must be "w" or "b", found "x"',
		],
		["4k3/8/8/8/8/8/8/4K3 w X - 0 1", 'Invalid castling rights "X"'],
		["4k3/8/8/8/8/8/8/4K3 w - e9 0 1", 'Invalid en passant square "e9"'],
		[
			"4k3/8/8/8/8/8/8/4K3 w - - x 1",
			'Halfmove clock must be a whole number, found "x"',
		],
		[
			"4k3/8/8/8/8/8/8/4K3 w - - 0 x",
			'Fullmove number must be a whole number, found "x"',
		],
		[
			"4k3/8/8/8/8/8/8/8 w - - 0 1",
			"White must have exactly one king, found 0",
		],
		[
			"4k3/8/8/8/8/8/8/P3K3 w - - 0 1",
			"Pawn on a1: pawns cannot stand on the first or last rank",
		],
		[
			"4k3/8/8/8/8/8/8/4K3 w - e6 0 1",
			"No pawn can be captured en passant on e6",
		],
		[
			"4k3/8/8/8/8/8/8/4K3 w K - 0 1",
			"White cannot castle kingside: king or rook is not on its starting square",
		],
		["4k3/8/8/8/8/8/8/4K3 w - - 0 0", "Fullmove number cannot be 0"],
		[
			"4k3/8/8/8/8/8/8/4RK2 w - - 0 1",
			"The side that is not to move is in check",
		],
	])("explains why %j is rejected", (text, message) => {
		expect(loadFen(text)).toEqual({ ok: false, error: [message] });
	});

	it("lists every violation of an impossible position", () => {
		expect(loadFen("8/8/8/8/8/8/8/8 w - - 0 1")).toEqual({
			ok: false,
			error: [
				"White must have exactly one king, found 0",
				"Black must have exactly one king, found 0",
			],
		});
	});
});
