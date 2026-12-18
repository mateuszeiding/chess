import * as Fen from "../../model/Fen";
import type { Position } from "../../model/Position";
import type { Move } from "../../movement/Move";

/**
 * A value equal for two positions exactly when they are the "same position"
 * for repetition (rules spec, "Same position"): same pieces on the same
 * squares, same side to move, same castling rights (the stored flags), and
 * the en passant square only if an en passant capture is among `legalMoves`.
 */
export function repetitionKey(
	position: Position,
	legalMoves: readonly Move[],
): string {
	const [placement, side, castling, enPassant] =
		Fen.stringify(position).split(" ");
	const canCaptureEnPassant = legalMoves.some(
		(move) => move.kind === "en-passant",
	);
	return [
		placement,
		side,
		castling,
		canCaptureEnPassant ? enPassant : "-",
	].join(" ");
}

/**
 * How many times `key` occurs in `history` plus one for the current
 * position (rules spec, decision 1). The map key -> count lives only for
 * this call.
 */
export function occurrences(key: string, history: readonly string[]): number {
	const counts = new Map<string, number>();
	for (const earlier of history) {
		counts.set(earlier, (counts.get(earlier) ?? 0) + 1);
	}
	return (counts.get(key) ?? 0) + 1;
}
