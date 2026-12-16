import type { Piece } from "../../model/Piece";
import type { Position } from "../../model/Position";
import type { Square } from "../../model/Square";
import type { CaptureMove, QuietMove } from "../Move";

/** The piece on `from` if it belongs to the side to move, else `null`. */
export function moverAt(position: Position, from: Square): Piece | null {
	const piece = position.board.get(from);
	return piece?.color === position.sideToMove ? piece : null;
}

/**
 * `piece` moving from `from` to `to`: `quiet` onto an empty square, `capture`
 * onto an enemy piece, `null` onto an own piece.
 */
export function quietOrCapture(
	position: Position,
	from: Square,
	to: Square,
	piece: Piece,
): QuietMove | CaptureMove | null {
	const target = position.board.get(to);
	if (target === null) {
		return { kind: "quiet", from, to, piece };
	}
	if (target.color === piece.color) {
		return null;
	}
	return { kind: "capture", from, to, piece, captured: target };
}
