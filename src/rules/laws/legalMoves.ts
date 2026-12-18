import type { Position } from "../../model/Position";
import type { Move } from "../../movement/Move";
import { applyMove, generateMoves, isAttacked } from "../../movement/movement";

/**
 * The pseudo-legal moves of `position` after which the mover's own king is
 * not attacked. Same precondition as `generateMoves`: the side not to move
 * is not in check (guaranteed by `LegalPosition`).
 */
export function legalMoves(position: Position): readonly Move[] {
	const mover = position.sideToMove;
	return generateMoves(position).filter((move) => {
		const next = applyMove(position, move);
		return !isAttacked(next, next.kingOf(mover), next.sideToMove);
	});
}
