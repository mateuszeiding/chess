import type { Color, PieceType } from "../model/Piece";
import type { Position } from "../model/Position";
import type { Square } from "../model/Square";
import {
	ALL_DIRECTIONS,
	DIAGONAL,
	KNIGHT_JUMPS,
	type Offset,
	STRAIGHT,
} from "./generators/directions";

/**
 * Whether a piece of `byColor` could capture on `square` if an enemy piece
 * stood there, regardless of who occupies it now (so the square of a defended
 * piece counts as attacked). Pawns attack diagonally forward only; en passant
 * does not count.
 */
export function isAttacked(
	position: Position,
	square: Square,
	byColor: Color,
): boolean {
	const board = position.board;
	const isAt = (offset: Offset, types: readonly PieceType[]): boolean => {
		const from = square.offset(...offset);
		const piece = from && board.get(from);
		return !!piece && piece.color === byColor && types.includes(piece.type);
	};
	const slidesFrom = (
		direction: Offset,
		types: readonly PieceType[],
	): boolean => {
		for (
			let from = square.offset(...direction);
			from !== null;
			from = from.offset(...direction)
		) {
			const piece = board.get(from);
			if (piece !== null) {
				return piece.color === byColor && types.includes(piece.type);
			}
		}
		return false;
	};
	// A pawn attacks forward, so look one rank back from its point of view.
	const pawnRank = byColor === "white" ? -1 : 1;

	return (
		isAt([-1, pawnRank], ["pawn"]) ||
		isAt([1, pawnRank], ["pawn"]) ||
		KNIGHT_JUMPS.some((offset) => isAt(offset, ["knight"])) ||
		ALL_DIRECTIONS.some((offset) => isAt(offset, ["king"])) ||
		STRAIGHT.some((d) => slidesFrom(d, ["rook", "queen"])) ||
		DIAGONAL.some((d) => slidesFrom(d, ["bishop", "queen"]))
	);
}
