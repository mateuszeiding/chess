import { describe, expect, it } from "vitest";
import { loadFen } from "./loadFen";
import { loadPgn } from "./loadPgn";

describe("loadPgn", () => {
	it("gives the game described by a valid text", () => {
		const result = loadPgn("1. e4 e5");
		expect(result.ok && result.value.moves.length).toBe(2);
	});

	it.each([
		["", "The text is empty"],
		["[Event", "Cannot read the header: [Event"],
		["{", 'A comment is not closed: "}" is missing'],
		["(", 'A variation is not closed: ")" is missing'],
		["1. e4 e5 2. Nf6", 'Move 2, White: "Nf6" is not a legal move'],
		["1. e4 e4", 'Move 1, Black: "e4" is not a legal move'],
		[
			'[FEN "4k3/8/8/8/8/5N2/8/1N2K3 w - - 0 1"]\n1. Nd2',
			'Move 1, White: "Nd2" fits more than one legal move',
		],
		[
			'[FEN "4k3/8/8/8/8/8/8/4K3 w - - 0 1"]\n1. Ke2',
			'Move 1, White: "Ke2" comes after the end of the game',
		],
	])("explains why %j is rejected", (text, message) => {
		expect(loadPgn(text)).toEqual({ ok: false, error: [message] });
	});

	it.each([
		"x",
		"8/8/8/8/8/8/8/8 w - - 0 1",
		"4k3/8/8/8/8/8/8/4RK2 w - - 0 1",
	])("gives the same reasons as the FEN field for %j", (fen) => {
		const expected = loadFen(fen);
		expect(expected.ok).toBe(false);
		expect(loadPgn(`[FEN "${fen}"]`)).toEqual(expected);
	});
});
