import type { PieceType } from "../model/Piece";
import type { Move } from "../movement/Move";
import type { LegalPosition } from "../rules/LegalPosition";
import { err, ok, type Result } from "../shared/Result";
import { withPlainDashes } from "./plainDashes";

/**
 * Writes one move the way chess players do, for example "Nf3" or "exd8=Q+",
 * and reads it back (notation spec, "SAN rules"). Use as
 * `import * as San from "./San"`.
 *
 * The text depends on the position before the move (which other pieces could
 * go to the same square) and after it (check, checkmate), so a move alone is
 * not enough.
 */

/**
 * - `illegal-move`: no legal move has this spelling.
 * - `ambiguous-move`: several legal moves have it.
 */
export type SanError = {
	readonly code: "illegal-move" | "ambiguous-move";
};

/**
 * The exact SAN of `move`, a legal move in `before`. `after` is the position
 * it leads to; pass it when it is already known, to avoid computing it again.
 * Throws `IllegalMoveError` when `after` is left out and `move` is not legal.
 */
export function stringify(
	before: LegalPosition,
	move: Move,
	after: LegalPosition = before.play(move),
): string {
	const { inCheck, legalMoves } = after.analyze([]);
	const suffix = !inCheck ? "" : legalMoves.length === 0 ? "#" : "+";
	return shortestSpelling(before, move) + suffix;
}

/**
 * The legal move in `before` that `text` describes. Never throws.
 *
 * Accepts the exact SAN and what other programs write instead: missing or
 * superfluous "+" / "#", "!" and "?" at the end, zeros or other
 * dashes in castling, a promotion without "=", and more of the origin than needed ("Ngf3",
 * "Ng1f3"). Built from the same spellings as `stringify`; there is no second
 * description of SAN.
 */
export function parse(
	before: LegalPosition,
	text: string,
): Result<Move, SanError> {
	const wanted = normalize(text);
	const matches = before
		.analyze([])
		.legalMoves.filter((move) =>
			spellings(move).some((spelling) => normalize(spelling) === wanted),
		);
	if (matches.length === 0) {
		return err({ code: "illegal-move" });
	}
	return matches.length === 1
		? ok(matches[0])
		: err({ code: "ambiguous-move" });
}

const PIECE_LETTERS: Record<PieceType, string> = {
	king: "K",
	queen: "Q",
	rook: "R",
	bishop: "B",
	knight: "N",
	pawn: "",
};

/**
 * Every way to write `move` without "+" and "#", from the shortest: they
 * differ in how much of the origin they name (nothing, file, rank, both).
 * The single description of SAN in this module.
 */
function spellings(move: Move): readonly string[] {
	if (move.kind === "castling") {
		return [move.side === "kingside" ? "O-O" : "O-O-O"];
	}
	const [file, rank] = move.from.name;
	const isPawnCapture = move.piece.type === "pawn" && isCapture(move);
	const origins = [...(isPawnCapture ? [] : [""]), file, rank, file + rank];
	const target = (isCapture(move) ? "x" : "") + move.to.name;
	const promotion =
		move.kind === "promotion" ? `=${PIECE_LETTERS[move.promoteTo]}` : "";
	return origins.map(
		(origin) => PIECE_LETTERS[move.piece.type] + origin + target + promotion,
	);
}

function isCapture(move: Move): boolean {
	return (
		move.kind === "capture" ||
		move.kind === "en-passant" ||
		(move.kind === "promotion" && move.captured !== null)
	);
}

/** The first spelling of `move` that no other legal move shares. */
function shortestSpelling(before: LegalPosition, move: Move): string {
	const others = before
		.analyze([])
		.legalMoves.filter(
			(other) => other.to === move.to && other.from !== move.from,
		)
		.flatMap(spellings);
	const own = spellings(move);
	return own.find((spelling) => !others.includes(spelling)) ?? own[0];
}

/** Drops what other programs leave out or add, so only the move remains. */
function normalize(text: string): string {
	return withPlainDashes(text)
		.replace(/[+#!?]+$/, "")
		.replace("=", "")
		.replace(/^0-0(-0)?$/, (zeros) => zeros.replaceAll("0", "O"));
}
