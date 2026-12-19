import { type Color, opposite } from "../model/Piece";
import { Position } from "../model/Position";
import type { Move } from "../movement/Move";
import { applyMove, isAttacked } from "../movement/movement";
import { err, ok, type Result } from "../shared/Result";
import type { Analysis } from "./Analysis";
import { legalMoves } from "./laws/legalMoves";
import { hasLoneKing, isInsufficientMaterial } from "./laws/material";
import { occurrences, repetitionKey } from "./laws/repetition";
import type { ClaimableDraw, Outcome } from "./Outcome";

/**
 * Why `LegalPosition.load` rejects a position. Positions that break model
 * invariants never get here: `Position.create` already rejects them.
 * - `opponent-in-check`: the side not to move is in check.
 */
export type LoadError = { readonly code: "opponent-in-check" };

/** `play` was given a move that is not legal here: a programmer error. */
export class IllegalMoveError extends Error {
	readonly move: Move;

	constructor(move: Move) {
		super(`Illegal move from ${move.from.name} to ${move.to.name}`);
		this.move = move;
	}
}

/**
 * A position the referee has approved (rules spec, decision 4): the side not
 * to move is not in check, so the movement layer's precondition holds.
 * Created only by `load` (checked) and `play` (legal by construction);
 * the private constructor makes any other way a compile error.
 *
 * The operations are methods (decision 6); they compose the small functions
 * in `laws/` (`legalMoves`, `isInsufficientMaterial`, `hasLoneKing`,
 * `repetitionKey`, `occurrences`).
 */
export class LegalPosition {
	readonly position: Position;
	/** Computed on first use; the object stays immutable from outside. */
	private cachedMoves: readonly Move[] | null = null;
	private cachedKey: string | null = null;

	private constructor(position: Position) {
		this.position = position;
	}

	/** The start position, known to be legal. */
	static initial(): LegalPosition {
		return new LegalPosition(Position.initial());
	}

	/**
	 * Checks a position from outside (for example from FEN). A position that
	 * is already checkmate or stalemate, or past the seventy-five-move limit,
	 * loads fine; `analyze` reports its outcome.
	 */
	static load(position: Position): Result<LegalPosition, LoadError> {
		const mover = position.sideToMove;
		if (isAttacked(position, position.kingOf(opposite(mover)), mover)) {
			return err({ code: "opponent-in-check" });
		}
		return ok(new LegalPosition(position));
	}

	/**
	 * The position after `move`. Throws `IllegalMoveError` unless `move` is
	 * one of the legal moves here (compared by value). Does not look at the
	 * outcome: stopping play after the game ends is the game layer's job.
	 */
	play(move: Move): LegalPosition {
		const legal = this.legalMoves().find((candidate) =>
			sameMove(candidate, move),
		);
		if (legal === undefined) {
			throw new IllegalMoveError(move);
		}
		return new LegalPosition(applyMove(this.position, legal));
	}

	/**
	 * The full verdict on this position. `history` holds the positions
	 * before this one, oldest first, as the game layer built them with
	 * `play`; it is trusted, not validated. This position is not in it.
	 */
	analyze(history: readonly LegalPosition[]): Analysis {
		const { board, sideToMove, halfmoveClock } = this.position;
		const moves = this.legalMoves();
		const inCheck = isAttacked(
			this.position,
			this.position.kingOf(sideToMove),
			opposite(sideToMove),
		);
		const seen = occurrences(
			this.repetitionKey(),
			history.map((earlier) => earlier.repetitionKey()),
		);

		let outcome: Outcome = { kind: "ongoing" };
		if (moves.length === 0) {
			outcome = inCheck
				? { kind: "checkmate", winner: opposite(sideToMove) }
				: { kind: "draw", reason: "stalemate" };
		} else if (isInsufficientMaterial(board)) {
			outcome = { kind: "draw", reason: "insufficient-material" };
		} else if (seen >= 5) {
			outcome = { kind: "draw", reason: "fivefold-repetition" };
		} else if (halfmoveClock >= 150) {
			outcome = { kind: "draw", reason: "seventy-five-move-rule" };
		}

		let claimableDraw: ClaimableDraw | null = null;
		if (outcome.kind === "ongoing") {
			if (seen >= 3) {
				claimableDraw = "threefold-repetition";
			} else if (halfmoveClock >= 100) {
				claimableDraw = "fifty-move-rule";
			}
		}

		return { legalMoves: moves, inCheck, outcome, claimableDraw };
	}

	/**
	 * `color` has anything besides its king. A deliberate simplification of
	 * "some sequence of legal moves gives mate" (clock spec, decision 4).
	 */
	canWin(color: Color): boolean {
		return !hasLoneKing(this.position.board, color);
	}

	private legalMoves(): readonly Move[] {
		this.cachedMoves ??= legalMoves(this.position);
		return this.cachedMoves;
	}

	private repetitionKey(): string {
		this.cachedKey ??= repetitionKey(this.position, this.legalMoves());
		return this.cachedKey;
	}
}

/**
 * Moves are equal when kind, squares and promotion piece match; the other
 * fields follow from the position.
 */
function sameMove(a: Move, b: Move): boolean {
	if (a.kind !== b.kind || a.from !== b.from || a.to !== b.to) {
		return false;
	}
	return (
		a.kind !== "promotion" ||
		(b.kind === "promotion" && a.promoteTo === b.promoteTo)
	);
}
