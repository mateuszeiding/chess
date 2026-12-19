import * as Fen from "../../model/Fen";
import type { PositionViolation } from "../../model/Position";
import { LegalPosition, type LoadError } from "../../rules/LegalPosition";
import { err, type Result } from "../../shared/Result";
import { colorName } from "./colorName";

/**
 * Turns text typed by the user into a position a game can start from:
 * `Fen.parse`, then `LegalPosition.load`. A rejected text gives readable
 * reasons, at least one: an impossible position lists all its violations,
 * any other error gives one.
 */
export function loadFen(
	text: string,
): Result<LegalPosition, readonly string[]> {
	const parsed = Fen.parse(text);
	if (!parsed.ok) {
		return err(fenErrorTexts(parsed.error));
	}
	const loaded = LegalPosition.load(parsed.value);
	return loaded.ok ? loaded : err(fenErrorTexts(loaded.error));
}

/** Readable reasons why a FEN is rejected, at least one. */
export function fenErrorTexts(
	error: Fen.FenError | LoadError,
): readonly string[] {
	switch (error.code) {
		case "wrong-field-count":
			return [
				`Expected 6 fields separated by single spaces, found ${error.found}`,
			];
		case "wrong-rank-count":
			return [`Expected 8 ranks, found ${error.found}`];
		case "wrong-rank-width":
			return [
				`Rank ${error.rank} describes ${error.width} squares instead of 8`,
			];
		case "unknown-piece":
			return [`Unknown piece "${error.char}"`];
		case "invalid-side-to-move":
			return [`Side to move must be "w" or "b", found "${error.found}"`];
		case "invalid-castling":
			return [`Invalid castling rights "${error.found}"`];
		case "invalid-en-passant":
			return [`Invalid en passant square "${error.found}"`];
		case "invalid-halfmove-clock":
			return [`Halfmove clock must be a whole number, found "${error.found}"`];
		case "invalid-fullmove-number":
			return [`Fullmove number must be a whole number, found "${error.found}"`];
		case "invalid-position":
			return error.violations.map(violationText);
		case "opponent-in-check":
			return ["The side that is not to move is in check"];
	}
}

function violationText(violation: PositionViolation): string {
	switch (violation.code) {
		case "king-count":
			return `${colorName(violation.color)} must have exactly one king, found ${violation.count}`;
		case "pawn-on-back-rank":
			return `Pawn on ${violation.square.name}: pawns cannot stand on the first or last rank`;
		case "invalid-en-passant-square":
			return `No pawn can be captured en passant on ${violation.square.name}`;
		case "castling-without-pieces":
			return `${colorName(violation.color)} cannot castle ${violation.side}: king or rook is not on its starting square`;
		case "invalid-halfmove-clock":
			return `Halfmove clock cannot be ${violation.value}`;
		case "invalid-fullmove-number":
			return `Fullmove number cannot be ${violation.value}`;
	}
}
