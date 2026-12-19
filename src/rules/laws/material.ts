import type { Board } from "../../model/Board";
import type { Color } from "../../model/Piece";

/**
 * Neither side can ever checkmate (rules spec, decision 5), only in these
 * cases:
 * - king against king;
 * - king and one bishop, or king and one knight, against a lone king;
 * - only kings and bishops, every bishop on squares of the same colour.
 */
export function isInsufficientMaterial(board: Board): boolean {
	const others = [...board.pieces()].filter(
		([, piece]) => piece.type !== "king",
	);
	if (others.length === 0) {
		return true;
	}
	if (others.length === 1) {
		const type = others[0][1].type;
		return type === "bishop" || type === "knight";
	}
	if (others.some(([, piece]) => piece.type !== "bishop")) {
		return false;
	}
	const colours = new Set(
		others.map(([square]) => (square.file + square.rank) % 2),
	);
	return colours.size === 1;
}

/** The king is the only piece `color` has left. */
export function hasLoneKing(board: Board, color: Color): boolean {
	return [...board.pieces()].every(
		([, piece]) => piece.color !== color || piece.type === "king",
	);
}
