import { Game } from "../game/Game";
import type { GameResult } from "../game/GameResult";
import * as Fen from "../model/Fen";
import { LegalPosition, type LoadError } from "../rules/LegalPosition";
import { err, ok, type Result } from "../shared/Result";
import {
	type PgnTextError,
	RESULT_MARKERS,
	type ResultMarker,
	readPgnText,
} from "./pgn/readPgnText";
import * as San from "./San";
import { type Turn, turnAt } from "./turnAt";

/**
 * Converts between a whole `Game` and PGN text (notation spec). `Pgn` knows
 * `Game`, `Game` does not know `Pgn`. Use as `import * as Pgn from "./Pgn"`.
 *
 * `parse(stringify(game))` gives the same start, moves and winner. The reason
 * of a claimed draw is not kept: it comes back as a draw by agreement.
 *
 * A game decided on time has the header `[Termination "time forfeit"]` after
 * `Result`. When reading it (in any letter case), a result equal to what
 * `game.loseOnTime()` would give becomes that decision; any other result is
 * read as without the header.
 */

/**
 * Why a text is not a PGN this program can play.
 * - the cases of `PgnTextError`: the text cannot be cut into parts;
 * - `invalid-fen`: the `FEN` header is rejected, with the reason;
 * - the cases of `SanError` and `move-after-end` (the game had already ended
 *   on the board): `turn` is counted from the start position, `text` is the
 *   move as written.
 */
export type PgnError =
	| PgnTextError
	| { readonly code: "invalid-fen"; readonly reason: Fen.FenError | LoadError }
	| {
			readonly code: San.SanError["code"] | "move-after-end";
			readonly turn: Turn;
			readonly text: string;
	  };

/**
 * The game up to the cursor: the seven standard headers, `SetUp` and `FEN`
 * when it did not start from the initial position, then the moves in SAN in
 * lines of at most 80 characters, ended by the result.
 */
export function stringify(game: Game): string {
	const result = markerOf(game.result);
	const fen = Fen.stringify(game.start.position);
	const headers = [
		["Event", "?"],
		["Site", "?"],
		["Date", "????.??.??"],
		["Round", "?"],
		["White", "?"],
		["Black", "?"],
		["Result", result],
		...(isDecidedOnTime(game.result) ? [["Termination", TIME_FORFEIT]] : []),
		...(fen === Fen.INITIAL
			? []
			: [
					["SetUp", "1"],
					["FEN", fen],
				]),
	].map(([name, value]) => `[${name} "${value}"]\n`);
	const words = [...moveWords(game), result];
	return `${headers.join("")}\n${breakLines(words).join("\n")}\n`;
}

/**
 * Plays the main line of `text`; the cursor is at the end. Never throws.
 *
 * A result the board does not show becomes a player's decision: "1-0" is
 * Black resigning, "0-1" White resigning, "1/2-1/2" an agreed draw
 * (decision 3). When the game ended on the board, the board counts. The
 * marker after the moves wins over the `Result` header.
 */
export function parse(text: string): Result<Game, PgnError> {
	const read = readPgnText(text);
	if (!read.ok) {
		return read;
	}
	const { headers, moves, result } = read.value;
	const start = readStart(headers.get("FEN"));
	if (!start.ok) {
		return start;
	}

	const game = new Game(start.value);
	let current = start.value;
	for (const [played, move] of moves.entries()) {
		const reject = (code: San.SanError["code"] | "move-after-end") =>
			err({ code, turn: turnAt(start.value, played), text: move });
		if (game.result.kind !== "ongoing") {
			return reject("move-after-end");
		}
		const legal = San.parse(current, move);
		if (!legal.ok) {
			return reject(legal.error.code);
		}
		game.play(legal.value);
		current = game.steps[played].position;
	}

	const marker = result ?? headers.get("Result");
	const termination = headers.get("Termination")?.toLowerCase();
	if (termination !== TIME_FORFEIT || !applyLossOnTime(game, marker)) {
		applyResult(game, marker);
	}
	return ok(game);
}

const MAX_LINE_LENGTH = 80;

/** The value of the `Termination` header for a game decided on time. */
const TIME_FORFEIT = "time forfeit";

function isDecidedOnTime(result: GameResult): boolean {
	return (
		result.kind === "timeout" ||
		(result.kind === "draw" && result.reason === "timeout-against-lone-king")
	);
}

function markerOf(result: GameResult): ResultMarker {
	switch (result.kind) {
		case "ongoing":
			return "*";
		case "draw":
			return "1/2-1/2";
		case "checkmate":
		case "resignation":
		case "timeout":
			return result.winner === "white" ? "1-0" : "0-1";
	}
}

/** Moves with the numbers before them: "1.", "e4", "e5", "2.", ... */
function moveWords({ start, steps }: Game): string[] {
	return steps.flatMap(({ move, position }, played) => {
		const before = played === 0 ? start : steps[played - 1].position;
		const san = San.stringify(before, move, position);
		const { number, color } = turnAt(start, played);
		if (color === "white") {
			return [`${number}.`, san];
		}
		return played === 0 ? [`${number}...`, san] : [san];
	});
}

function breakLines(words: readonly string[]): string[] {
	const lines = [""];
	for (const word of words) {
		const line = lines[lines.length - 1];
		if (line === "") {
			lines[lines.length - 1] = word;
		} else if (line.length + 1 + word.length <= MAX_LINE_LENGTH) {
			lines[lines.length - 1] = `${line} ${word}`;
		} else {
			lines.push(word);
		}
	}
	return lines;
}

function readStart(fen: string | undefined): Result<LegalPosition, PgnError> {
	if (fen === undefined) {
		return ok(LegalPosition.initial());
	}
	const parsed = Fen.parse(fen);
	const loaded = parsed.ok ? LegalPosition.load(parsed.value) : parsed;
	return loaded.ok
		? loaded
		: err({ code: "invalid-fen", reason: loaded.error });
}

/**
 * Ends the game on time if that gives the result `marker` says; otherwise
 * leaves it as it was and returns `false`.
 */
function applyLossOnTime(game: Game, marker: string | undefined): boolean {
	if (game.result.kind !== "ongoing") {
		return false;
	}
	game.loseOnTime();
	if (markerOf(game.result) === marker) {
		return true;
	}
	game.undo();
	return false;
}

/** `marker` may be any text: it can come from a header. */
function applyResult(game: Game, marker: string | undefined): void {
	if (game.result.kind !== "ongoing") {
		return;
	}
	switch (RESULT_MARKERS.find((known) => known === marker)) {
		case "1-0":
			game.resign("black");
			break;
		case "0-1":
			game.resign("white");
			break;
		case "1/2-1/2":
			game.agreeDraw();
			break;
	}
}
