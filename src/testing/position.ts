import * as Fen from "../model/Fen";
import type { Position } from "../model/Position";
import type { Move } from "../movement/Move";

/** Test helper: the position described by `fen`; throws if it is rejected. */
export function position(fen: string): Position {
	const result = Fen.parse(fen);
	if (!result.ok) {
		throw new Error(`Invalid test FEN "${fen}": ${result.error.code}`);
	}
	return result.value;
}

/** Test helper: the sorted target square names of `moves`. */
export function targets(moves: readonly Move[]): string[] {
	return moves.map((move) => move.to.name).sort();
}
