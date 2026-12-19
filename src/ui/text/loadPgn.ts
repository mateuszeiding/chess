import type { Game } from "../../game/Game";
import * as Pgn from "../../notation/Pgn";
import type { Turn } from "../../notation/turnAt";
import { err, type Result } from "../../shared/Result";
import { colorName } from "./colorName";
import { fenErrorTexts } from "./loadFen";

/**
 * Turns PGN text typed by the user into a game. A rejected text gives
 * readable reasons, at least one; a rejected `FEN` header gives the same ones
 * as `loadFen`.
 */
export function loadPgn(text: string): Result<Game, readonly string[]> {
	const parsed = Pgn.parse(text);
	return parsed.ok ? parsed : err(pgnErrorTexts(parsed.error));
}

function pgnErrorTexts(error: Pgn.PgnError): readonly string[] {
	switch (error.code) {
		case "empty":
			return ["The text is empty"];
		case "invalid-header":
			return [`Cannot read the header: ${error.line}`];
		case "unclosed-comment":
			return ['A comment is not closed: "}" is missing'];
		case "unclosed-variation":
			return ['A variation is not closed: ")" is missing'];
		case "invalid-fen":
			return fenErrorTexts(error.reason);
		case "illegal-move":
			return [`${moveName(error)} is not a legal move`];
		case "ambiguous-move":
			return [`${moveName(error)} fits more than one legal move`];
		case "move-after-end":
			return [`${moveName(error)} comes after the end of the game`];
	}
}

function moveName({ turn, text }: { turn: Turn; text: string }): string {
	return `Move ${turn.number}, ${colorName(turn.color)}: "${text}"`;
}
