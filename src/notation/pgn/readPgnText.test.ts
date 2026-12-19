import { describe, expect, it } from "vitest";
import { readPgnText } from "./readPgnText";

function read(text: string) {
	const result = readPgnText(text);
	if (!result.ok) {
		throw new Error(`Rejected: ${result.error.code}`);
	}
	return result.value;
}

describe("readPgnText", () => {
	it("reads headers, moves and the result", () => {
		const pgn = read('[White "Ann"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 1-0\n');
		expect([...pgn.headers]).toEqual([
			["White", "Ann"],
			["Result", "1-0"],
		]);
		expect(pgn.moves).toEqual(["e4", "e5", "Nf3"]);
		expect(pgn.result).toBe("1-0");
	});

	it.each([
		["e4 e5", ["e4", "e5"], null],
		["1.e4 e5 2.Nf3", ["e4", "e5", "Nf3"], null],
		["12... e5 13. Ke2 *", ["e5", "Ke2"], "*"],
		["1. ... e5", ["e5"], null],
		["1.O-O 0-0 2.0-0-0 0-1", ["O-O", "0-0", "0-0-0"], "0-1"],
		["1. e4 {good ) 1-0 d4} e5", ["e4", "e5"], null],
		["1. e4{glued}e5", ["e4", "e5"], null],
		["1. e4 ; rest ( {\ne5", ["e4", "e5"], null],
		["1. e4 (1. d4 (1. c4) {)} d5) e5", ["e4", "e5"], null],
		["1. e4 (1. d4 ; note )\n d5 1-0) e5", ["e4", "e5"], null],
		["1. e4 $1 e5 $14 2. Nf3! ?!", ["e4", "e5", "Nf3!"], null],
		["e4\n% skipped 1-0 {\ne5", ["e4", "e5"], null],
		["1. e4 1/2-1/2 2. d4 *", ["e4"], "1/2-1/2"],
		["*", [], "*"],
		["hello )", ["hello", ")"], null],
		[
			"1. e4 {good\n% x} e5\n2. Nf3 {ok} Nc6 *",
			["e4", "e5", "Nf3", "Nc6"],
			"*",
		],
		["1. e4 (1. d4\n% skipped )\nd5) e5", ["e4", "e5"], null],
		["1. e4 e5 2.1-0", ["e4", "e5"], "1-0"],
		["1. e4 e5 2.*", ["e4", "e5"], "*"],
		["1. e4 e5*", ["e4", "e5"], "*"],
		["1. e4$1 e5$1$14 $2$3 2. Nf3", ["e4", "e5", "Nf3"], null],
		["1…e5 2… Nf6 –", ["e5", "Nf6", "–"], null],
		["1. e4 1–0", ["e4"], "1-0"],
		["1. e4 0—1", ["e4"], "0-1"],
		["1. e4 ½-½", ["e4"], "1/2-1/2"],
		["1. e4 ½–½", ["e4"], "1/2-1/2"],
		["1. e4 1/2‑1/2", ["e4"], "1/2-1/2"],
		["2. g4 Qh4#0-1", ["g4", "Qh4#"], "0-1"],
		["1. e41-0 e5", ["e4"], "1-0"],
		["1. Nf3½–½", ["Nf3"], "1/2-1/2"],
		["1. O-O0-1", ["O-O"], "0-1"],
		["1. 0-0-01-0", ["0-0-0"], "1-0"],
		["1. e4$11-0", ["e4"], "1-0"],
		["1. e4 11-0", ["e4", "11-0"], null],
		// "%" skips a line only when it is the first character.
		["e4\n %e5 d4", ["e4", "%e5", "d4"], null],
	])("reads the moves of %j", (text, moves, result) => {
		const pgn = read(text);
		expect(pgn.moves).toEqual(moves);
		expect(pgn.result).toBe(result);
	});

	it.each([
		'[White "Ann"] [Result "1-0"]\n\n1. e4 *',
		'[White "Ann"]\n[Result "1-0"] 1. e4 *',
		'[White "Ann"][Result "1-0"]1. e4 *',
		'\n[White "Ann"]\n\n% skipped [\n[Result "1-0"]\n1. e4 *',
		'{My game} [White "Ann"] ; note\n[Result "1-0"]\n1. e4 *',
	])("finds the headers wherever they stand: %j", (text) => {
		const pgn = read(text);
		expect([...pgn.headers]).toEqual([
			["White", "Ann"],
			["Result", "1-0"],
		]);
		expect(pgn.moves).toEqual(["e4"]);
	});

	it("unescapes header values", () => {
		const pgn = read(String.raw`[White "A \"B\" \\ C"]`);
		expect(pgn.headers.get("White")).toBe(String.raw`A "B" \ C`);
	});

	it("accepts Windows line ends and a byte order mark", () => {
		const pgn = read('\uFEFF[White "Ann"]\r\n\r\n1. e4 ; note\r\ne5\r\n*');
		expect(pgn.headers.get("White")).toBe("Ann");
		expect(pgn.moves).toEqual(["e4", "e5"]);
		expect(pgn.result).toBe("*");
	});

	it.each([
		["", { code: "empty" }],
		["\uFEFF \r\n\t", { code: "empty" }],
		['[Event "x"', { code: "invalid-header", line: '[Event "x"' }],
		[
			'[White "Ann"] [Event x]\n[Site "b"]',
			{ code: "invalid-header", line: "[Event x]" },
		],
		["% only\n", { code: "empty" }],
		["1. e4 {open", { code: "unclosed-comment" }],
		["1. e4 (d4", { code: "unclosed-variation" }],
		["1. e4 (d4 {open", { code: "unclosed-comment" }],
	])("rejects %j", (text, error) => {
		expect(readPgnText(text)).toEqual({ ok: false, error });
	});
});
