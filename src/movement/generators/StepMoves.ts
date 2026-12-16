import type { Position } from "../../model/Position";
import type { Square } from "../../model/Square";
import type { Move } from "../Move";
import { moverAt, quietOrCapture } from "./basicMoves";
import type { Offset } from "./directions";
import type { MoveGenerator } from "./MoveGenerator";

/**
 * One step along each offset (knight: `KNIGHT_JUMPS`, king: `ALL_DIRECTIONS`).
 * A step onto an empty square is a `quiet` move, onto an enemy piece a
 * `capture`; off the board or onto an own piece gives nothing.
 */
export class StepMoves implements MoveGenerator {
	private readonly offsets: readonly Offset[];

	constructor(offsets: readonly Offset[]) {
		this.offsets = offsets;
	}

	generate(position: Position, from: Square): readonly Move[] {
		const piece = moverAt(position, from);
		if (piece === null) {
			return [];
		}
		return this.offsets.flatMap(([fileDelta, rankDelta]) => {
			const to = from.offset(fileDelta, rankDelta);
			const move = to && quietOrCapture(position, from, to, piece);
			return move ? [move] : [];
		});
	}
}
