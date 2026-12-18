import type { Position } from "../../model/Position";
import type { Move, PromotionType } from "../../movement/Move";

const PROMOTION_LETTERS: Record<PromotionType, string> = {
	queen: "Q",
	rook: "R",
	bishop: "B",
	knight: "N",
};

/** One line of the move list. */
export interface MoveRow {
	readonly number: number;
	/** `null` only in the first row of a game that started with Black to move. */
	readonly white: string | null;
	/** `null` when Black has not answered yet. */
	readonly black: string | null;
}

/**
 * The played `moves` in numbered pairs. `current` is the position after the
 * last of them; the first number and side are counted back from it, so a game
 * loaded from FEN keeps its numbering.
 *
 * A move is written as "e2–e4" (en dash), a promotion as "e7–e8=Q" (N for a
 * knight), castling as the king's move.
 */
export function moveRows(
	moves: readonly Move[],
	current: Position,
): readonly MoveRow[] {
	// Turns counted from White's move 1 (turn 0), so even turns are White's.
	const currentTurn =
		(current.fullmoveNumber - 1) * 2 + (current.sideToMove === "white" ? 0 : 1);
	const firstTurn = currentTurn - moves.length;
	const firstNumber = Math.floor(firstTurn / 2) + 1;

	const texts: readonly (string | null)[] = [
		...(firstTurn % 2 === 0 || moves.length === 0 ? [] : [null]),
		...moves.map(moveText),
	];
	return Array.from({ length: Math.ceil(texts.length / 2) }, (_, i) => ({
		number: firstNumber + i,
		white: texts[2 * i],
		black: texts[2 * i + 1] ?? null,
	}));
}

function moveText(move: Move): string {
	const squares = `${move.from.name}–${move.to.name}`;
	return move.kind === "promotion"
		? `${squares}=${PROMOTION_LETTERS[move.promoteTo]}`
		: squares;
}
