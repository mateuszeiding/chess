import { describe, expect, it } from "vitest";
import { Game } from "../game/Game";
import * as Fen from "../model/Fen";
import { gameFrom } from "../testing/game";
import * as Pgn from "./Pgn";
import * as San from "./San";

const BLACK_FIRST = "4k3/4p3/8/8/8/8/8/4K3 b - - 0 12";
const FOOLS_MATE = ["f3", "e5", "g4", "Qh4#"];
const SHUFFLE = ["Nf3", "Nf6", "Ng1", "Ng8"];

/** Plays moves written in SAN. */
function play(game: Game, ...moves: readonly string[]): Game {
	for (const text of moves) {
		const before = game.steps.at(-1)?.position ?? game.start;
		const move = San.parse(before, text);
		if (!move.ok) {
			throw new Error(`Cannot play ${text}`);
		}
		game.play(move.value);
	}
	return game;
}

function parse(text: string): Game {
	const result = Pgn.parse(text);
	if (!result.ok) {
		throw new Error(`Rejected: ${JSON.stringify(result.error)}`);
	}
	return result.value;
}

const headersOf = (pgn: string) => pgn.split("\n\n")[0].split("\n");
const movesOf = (pgn: string) => pgn.split("\n\n")[1].trimEnd();
const moveNames = (game: Game) =>
	game.moves.map((m) => m.from.name + m.to.name);

const mated = () => play(new Game(), ...FOOLS_MATE);
const blackFirst = () => play(gameFrom(BLACK_FIRST), "e5", "Ke2");
const longGame = () =>
	play(new Game(), ...SHUFFLE, ...SHUFFLE, ...SHUFFLE, "Nf3", "Nf6", "Ng1");
function resigned(): Game {
	const game = play(new Game(), "e4", "e5");
	game.undo();
	game.resign("white");
	return game;
}
function agreed(): Game {
	const game = play(new Game(), "e4");
	game.agreeDraw();
	return game;
}
function lostOnTime(): Game {
	const game = play(new Game(), "e4");
	game.loseOnTime();
	return game;
}
function drawnOnTime(): Game {
	const game = gameFrom("4k3/8/8/8/8/8/8/Q3K3 w - - 0 1");
	game.loseOnTime();
	return game;
}

describe("stringify", () => {
	it("writes a new game", () => {
		expect(Pgn.stringify(new Game())).toBe(
			[
				'[Event "?"]',
				'[Site "?"]',
				'[Date "????.??.??"]',
				'[Round "?"]',
				'[White "?"]',
				'[Black "?"]',
				'[Result "*"]',
				"",
				"*",
				"",
			].join("\n"),
		);
	});

	it("writes a finished game", () => {
		const pgn = Pgn.stringify(mated());
		expect(headersOf(pgn)).toContain('[Result "0-1"]');
		expect(movesOf(pgn)).toBe("1. f3 e5 2. g4 Qh4# 0-1");
	});

	it("writes the start position and numbers from it", () => {
		const pgn = Pgn.stringify(blackFirst());
		expect(headersOf(pgn).slice(-2)).toEqual([
			'[SetUp "1"]',
			`[FEN "${BLACK_FIRST}"]`,
		]);
		expect(movesOf(pgn)).toBe("12... e5 13. Ke2 *");
	});

	it("writes decisions and leaves out undone moves", () => {
		expect(movesOf(Pgn.stringify(resigned()))).toBe("1. e4 0-1");
		expect(movesOf(Pgn.stringify(agreed()))).toBe("1. e4 1/2-1/2");
	});

	it("marks only games decided on time", () => {
		const mark = '[Termination "time forfeit"]';
		const lost = Pgn.stringify(lostOnTime());
		expect(headersOf(lost).slice(-2)).toEqual(['[Result "1-0"]', mark]);
		expect(movesOf(lost)).toBe("1. e4 1-0");
		expect(headersOf(Pgn.stringify(drawnOnTime())).slice(6, 8)).toEqual([
			'[Result "1/2-1/2"]',
			mark,
		]);
		expect(Pgn.stringify(resigned())).not.toContain("Termination");
		expect(Pgn.stringify(agreed())).not.toContain("Termination");
	});

	it("breaks lines at 80 characters", () => {
		const lines = movesOf(Pgn.stringify(longGame())).split("\n");
		expect(lines.length).toBeGreaterThan(1);
		expect(Math.max(...lines.map((line) => line.length))).toBeLessThanOrEqual(
			80,
		);
		const round = "Nf3 Nf6";
		const back = "Ng1 Ng8";
		expect(lines.join(" ")).toBe(
			`1. ${round} 2. ${back} 3. ${round} 4. ${back} 5. ${round} 6. ${back} 7. ${round} 8. Ng1 *`,
		);
	});

	it("fills a line up to exactly 80 characters", () => {
		const game = play(
			gameFrom("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 10"),
			...["Nc3", "Nf6", "Nd5", "Nxd5"],
			...["Nf3", "Nc6", "Ng1", "Nb8", "Nf3", "Nc6", "Ng1", "Nb8", "Nf3"],
		);
		const lines = movesOf(Pgn.stringify(game)).split("\n");
		expect(lines.map((line) => line.length)).toEqual([80, 1]);
	});
});

describe("parse", () => {
	it.each([
		["new", () => new Game()],
		["mated", mated],
		["Black first", blackFirst],
		["resigned", resigned],
		["agreed", agreed],
		["long", longGame],
		["lost on time", lostOnTime],
		["drawn on time", drawnOnTime],
	])("gives the same game back: %s", (_, create) => {
		const game = create();
		const read = parse(Pgn.stringify(game));
		expect(Fen.stringify(read.start.position)).toBe(
			Fen.stringify(game.start.position),
		);
		expect(moveNames(read)).toEqual(moveNames(game));
		expect(read.result).toEqual(game.result);
		expect(read.canRedo).toBe(false);
	});

	const ONGOING = { kind: "ongoing" };
	const WHITE_WON = { kind: "resignation", winner: "white" };
	it.each([
		["1. e4 1-0", WHITE_WON],
		["1. e4 0-1", { kind: "resignation", winner: "black" }],
		["1. e4 1/2-1/2", { kind: "draw", reason: "agreement" }],
		["1. e4 *", ONGOING],
		["1. e4", ONGOING],
		['[Result "1-0"]\n\n1. e4', WHITE_WON],
		['[Result "1-0"]\n\n1. e4 *', ONGOING],
		['[Result "1–0"]\n\n1. e4', WHITE_WON],
		['[Result "?"]\n\n1. e4', ONGOING],
		["1. f3 e5 2. g4 Qh4# 1-0", { kind: "checkmate", winner: "black" }],
	])("reads the result of %j", (text, result) => {
		expect(parse(text).result).toEqual(result);
	});

	it.each([
		["1. e4 1-0", { kind: "timeout", winner: "white" }],
		['[Result "1-0"]\n1. e4', { kind: "timeout", winner: "white" }],
		// White is not to move, so White cannot have run out of time.
		["1. e4 0-1", { kind: "resignation", winner: "black" }],
		["1. e4 1/2-1/2", { kind: "draw", reason: "agreement" }],
		["1. e4 *", ONGOING],
		["1. e4", ONGOING],
		["1. f3 e5 2. g4 Qh4# 0-1", { kind: "checkmate", winner: "black" }],
	])("believes a loss on time only when it fits: %j", (text, result) => {
		const game = parse(`[Termination "Time Forfeit"]\n\n${text}`);
		expect(game.result).toEqual(result);
	});

	it("ignores any other termination", () => {
		const game = parse('[Termination "normal"]\n\n1. e4 1-0');
		expect(game.result).toEqual(WHITE_WON);
	});

	it("undo first withdraws the result from the text", () => {
		const game = parse("1. e4 1-0");
		game.undo();
		expect(game.result).toEqual(ONGOING);
		expect(moveNames(game)).toEqual(["e2e4"]);
	});

	const WHITE_FIRST = { number: 1, color: "white" };
	it.each([
		["", { code: "empty" }],
		[
			"1. e4 e5 2. Nf6",
			{
				code: "illegal-move",
				turn: { number: 2, color: "white" },
				text: "Nf6",
			},
		],
		[
			'[FEN "4k3/8/8/8/8/5N2/8/1N2K3 w - - 0 1"]\n1. Nd2',
			{ code: "ambiguous-move", turn: WHITE_FIRST, text: "Nd2" },
		],
		[
			'[FEN "4k3/8/8/8/8/8/8/4K3 w - - 0 1"]\n1. Ke2',
			{ code: "move-after-end", turn: WHITE_FIRST, text: "Ke2" },
		],
		[
			'[FEN "x"]',
			{ code: "invalid-fen", reason: { code: "wrong-field-count", found: 1 } },
		],
		[
			'[FEN "4k3/8/8/8/8/8/8/4RK2 w - - 0 1"]',
			{ code: "invalid-fen", reason: { code: "opponent-in-check" } },
		],
	])("rejects %j", (text, error) => {
		expect(Pgn.parse(text)).toEqual({ ok: false, error });
	});
});
