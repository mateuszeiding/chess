import { type Color, opposite } from "../model/Piece";
import type { LegalPosition } from "../rules/LegalPosition";

/** Which turn it is: "12, black" is the one written "12...". */
export interface Turn {
	readonly number: number;
	readonly color: Color;
}

/**
 * The turn after `played` moves of a game that began at `start`; 0 is the
 * first move. The number comes from the start position, so a game loaded from
 * FEN keeps its numbering.
 */
export function turnAt(start: LegalPosition, played: number): Turn {
	const { fullmoveNumber, sideToMove } = start.position;
	const halfMoves = played + (sideToMove === "white" ? 0 : 1);
	return {
		number: fullmoveNumber + Math.floor(halfMoves / 2),
		color: played % 2 === 0 ? sideToMove : opposite(sideToMove),
	};
}
