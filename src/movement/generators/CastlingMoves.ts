import type { CastlingSide } from "../../model/CastlingRights";
import { opposite } from "../../model/Piece";
import type { Position } from "../../model/Position";
import { Square } from "../../model/Square";
import { isAttacked } from "../attacks";
import type { Move } from "../Move";
import { moverAt } from "./basicMoves";
import type { MoveGenerator } from "./MoveGenerator";

/** Files (0 = a) of the squares that matter for each castling side. */
const LAYOUT: Record<
	CastlingSide,
	{
		readonly mustBeEmpty: readonly number[];
		readonly kingPasses: number;
		readonly kingLands: number;
	}
> = {
	kingside: { mustBeEmpty: [5, 6], kingPasses: 5, kingLands: 6 },
	queenside: { mustBeEmpty: [1, 2, 3], kingPasses: 3, kingLands: 2 },
};

/**
 * Castling moves of the king on `from`, checked completely here (movement
 * spec, decision 3). A castling is produced only when all hold:
 *
 * 1. `position.castlingRights` still has that right (which, by the model's
 *    invariant 4, means king and rook stand on their start squares).
 * 2. Every square between king and rook is empty (kingside f, g; queenside
 *    b, c, d).
 * 3. The king is not attacked.
 * 4. The square the king passes over (f or d) and the square it lands on
 *    (g or c) are not attacked.
 *
 * The queenside b-square must be empty but may be attacked.
 */
export class CastlingMoves implements MoveGenerator {
	generate(position: Position, from: Square): readonly Move[] {
		const king = moverAt(position, from);
		const color = position.sideToMove;
		const rank = color === "white" ? 0 : 7;
		if (king?.type !== "king" || from !== Square.at(4, rank)) {
			return [];
		}
		const enemy = opposite(color);
		if (isAttacked(position, from, enemy)) {
			return [];
		}
		return (["kingside", "queenside"] as const)
			.filter((side) => position.castlingRights.has(color, side))
			.filter((side) =>
				LAYOUT[side].mustBeEmpty.every(
					(file) => position.board.get(Square.at(file, rank)) === null,
				),
			)
			.filter((side) =>
				[LAYOUT[side].kingPasses, LAYOUT[side].kingLands].every(
					(file) => !isAttacked(position, Square.at(file, rank), enemy),
				),
			)
			.map((side) => ({
				kind: "castling",
				from,
				to: Square.at(LAYOUT[side].kingLands, rank),
				color,
				side,
			}));
	}
}
