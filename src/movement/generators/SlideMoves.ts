import type { Position } from "../../model/Position";
import type { Square } from "../../model/Square";
import type { Move } from "../Move";
import { moverAt, quietOrCapture } from "./basicMoves";
import type { Offset } from "./directions";
import type { MoveGenerator } from "./MoveGenerator";

/**
 * Repeats each direction until something is in the way (rook: `STRAIGHT`,
 * bishop: `DIAGONAL`, queen: `ALL_DIRECTIONS`). Every empty square on the way
 * is a `quiet` move; the first enemy piece is a `capture` and stops that
 * direction; an own piece or the edge stops it without a move.
 */
export class SlideMoves implements MoveGenerator {
	private readonly directions: readonly Offset[];

	constructor(directions: readonly Offset[]) {
		this.directions = directions;
	}

	generate(position: Position, from: Square): readonly Move[] {
		const piece = moverAt(position, from);
		if (piece === null) {
			return [];
		}
		const moves: Move[] = [];
		for (const [fileDelta, rankDelta] of this.directions) {
			for (
				let to = from.offset(fileDelta, rankDelta);
				to !== null;
				to = to.offset(fileDelta, rankDelta)
			) {
				const move = quietOrCapture(position, from, to, piece);
				if (move !== null) {
					moves.push(move);
				}
				if (move?.kind !== "quiet") {
					break;
				}
			}
		}
		return moves;
	}
}
