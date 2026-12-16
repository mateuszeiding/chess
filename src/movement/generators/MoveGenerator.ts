import type { Position } from "../../model/Position";
import type { Square } from "../../model/Square";
import type { Move } from "../Move";

/**
 * Produces the pseudo-legal moves of the piece on one square (Strategy):
 * moves that follow how the piece moves, without checking whether the
 * mover's own king is left in check - the rules layer filters that.
 *
 * Contract for every implementation:
 * - Returns `[]` if `from` is empty or holds a piece of the side not to move.
 * - Never returns a move onto a piece of the mover's own colour.
 * - Never changes `position` (it cannot: positions are immutable).
 *
 * This interface is the seam that keeps move generation open: any
 * implementation can be replaced without touching the rest (Open/Closed).
 */
export interface MoveGenerator {
	generate(position: Position, from: Square): readonly Move[];
}
