import type { Piece } from "../../model/Piece";
import type { Position } from "../../model/Position";
import { Square } from "../../model/Square";
import { type Move, PROMOTION_TYPES } from "../Move";
import { moverAt } from "./basicMoves";
import type { MoveGenerator } from "./MoveGenerator";

/**
 * All pawn moves, written directly because pawn rules do not fit the regular
 * parts (movement spec, decision 2). "Forward" is towards rank 8 for White
 * and rank 1 for Black.
 *
 * - One step forward onto an empty square: `quiet`.
 * - From the start rank (2 for White, 7 for Black), two steps forward when
 *   both squares are empty: `double-step`.
 * - One step diagonally forward onto an enemy piece: `capture`.
 * - One step diagonally forward onto `position.enPassantSquare`:
 *   `en-passant`, capturing the pawn beside `from`.
 * - Any of the above landing on the last rank becomes four `promotion` moves,
 *   one per `PromotionType`, with `captured` set for a diagonal one.
 */
export class PawnMoves implements MoveGenerator {
	generate(position: Position, from: Square): readonly Move[] {
		const pawn = moverAt(position, from);
		if (pawn === null) {
			return [];
		}
		const board = position.board;
		const forward = pawn.color === "white" ? 1 : -1;
		const startRank = pawn.color === "white" ? 1 : 6;
		const lastRank = pawn.color === "white" ? 7 : 0;
		const moves: Move[] = [];

		/** A pawn move to `to`, as four promotions when it reaches the last rank. */
		const add = (to: Square, captured: Piece | null): void => {
			if (to.rank === lastRank) {
				for (const promoteTo of PROMOTION_TYPES) {
					moves.push({
						kind: "promotion",
						from,
						to,
						piece: pawn,
						promoteTo,
						captured,
					});
				}
			} else if (captured === null) {
				moves.push({ kind: "quiet", from, to, piece: pawn });
			} else {
				moves.push({ kind: "capture", from, to, piece: pawn, captured });
			}
		};

		const oneStep = from.offset(0, forward);
		if (oneStep !== null && board.get(oneStep) === null) {
			add(oneStep, null);
			const twoSteps = oneStep.offset(0, forward);
			if (
				from.rank === startRank &&
				twoSteps !== null &&
				board.get(twoSteps) === null
			) {
				moves.push({ kind: "double-step", from, to: twoSteps, piece: pawn });
			}
		}

		for (const side of [-1, 1]) {
			const to = from.offset(side, forward);
			if (to === null) {
				continue;
			}
			const target = board.get(to);
			if (target !== null && target.color !== pawn.color) {
				add(to, target);
			} else if (to === position.enPassantSquare) {
				moves.push({
					kind: "en-passant",
					from,
					to,
					piece: pawn,
					capturedOn: Square.at(to.file, from.rank),
				});
			}
		}
		return moves;
	}
}
