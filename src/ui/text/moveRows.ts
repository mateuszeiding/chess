import type { Step } from "../../game/Step";
import * as San from "../../notation/San";
import { turnAt } from "../../notation/turnAt";
import type { LegalPosition } from "../../rules/LegalPosition";

/** One line of the move list. */
export interface MoveRow {
	readonly number: number;
	/** `null` only in the first row of a game that started with Black to move. */
	readonly white: string | null;
	/** `null` when Black has not answered yet. */
	readonly black: string | null;
}

/**
 * The played `steps` of a game that began at `start`, in numbered pairs. A
 * game loaded from FEN keeps its numbering. Moves are written in SAN.
 */
export function moveRows(
	start: LegalPosition,
	steps: readonly Step[],
): readonly MoveRow[] {
	const first = turnAt(start, 0);
	const texts: readonly (string | null)[] = [
		...(first.color === "white" || steps.length === 0 ? [] : [null]),
		...steps.map(({ move, position }, i) => {
			const before = i === 0 ? start : steps[i - 1].position;
			return San.stringify(before, move, position);
		}),
	];
	return Array.from({ length: Math.ceil(texts.length / 2) }, (_, i) => ({
		number: first.number + i,
		white: texts[2 * i],
		black: texts[2 * i + 1] ?? null,
	}));
}
