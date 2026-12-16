import type { Position } from "../../model/Position";
import type { Square } from "../../model/Square";
import type { Move } from "../Move";
import type { MoveGenerator } from "./MoveGenerator";

/**
 * Several generators acting as one (a small Composite): the moves of all of
 * them, in order. The king is `StepMoves(ALL_DIRECTIONS)` combined with
 * `CastlingMoves`.
 */
export class CombinedMoves implements MoveGenerator {
	private readonly parts: readonly MoveGenerator[];

	constructor(parts: readonly MoveGenerator[]) {
		this.parts = parts;
	}

	generate(position: Position, from: Square): readonly Move[] {
		return this.parts.flatMap((part) => part.generate(position, from));
	}
}
