import type { Game } from "../../game/Game";
import type { Square } from "../../model/Square";
import type { Move, PromotionType } from "../../movement/Move";
import { type Listener, Signal, type Unsubscribe } from "../../shared/Signal";

/**
 * How far the player is with entering a move.
 * - `idle`: nothing is selected.
 * - `selected`: the piece on `from` is selected. It may have no moves.
 * - `promoting`: the pawn goes from `from` to `to`; the piece it becomes is
 *   not chosen yet, so the move is not played yet.
 */
export type MoveInputState =
	| { readonly kind: "idle" }
	| { readonly kind: "selected"; readonly from: Square }
	| {
			readonly kind: "promoting";
			readonly from: Square;
			readonly to: Square;
	  };

const IDLE: MoveInputState = { kind: "idle" };

/**
 * Turns clicks on squares into moves (a Presenter, UI spec, decision 2).
 * Knows nothing about HTML or the dialog. Which moves exist comes from
 * `game.legalMoves`; there are no chess rules here.
 *
 * - Any change of the game resets the state to `idle`.
 * - Signals after every change of its own state and after every change of the
 *   game, exactly once per click. A click that changes nothing does not
 *   signal.
 */
export class MoveInput {
	private readonly game: Game;
	private readonly changed = new Signal();
	private current: MoveInputState = IDLE;

	constructor(game: Game) {
		this.game = game;
		game.subscribe(() => this.moveTo(IDLE));
	}

	subscribe(listener: Listener): Unsubscribe {
		return this.changed.subscribe(listener);
	}

	get state(): MoveInputState {
		return this.current;
	}

	/** Where the selected piece may go, each square once; empty unless `selected`. */
	get targets(): readonly Square[] {
		if (this.current.kind !== "selected") {
			return [];
		}
		// A promotion is four moves to the same square.
		return [...new Set(this.movesFrom(this.current.from).map((m) => m.to))];
	}

	/**
	 * The player clicked `square`. "Own" is a piece of the side to move.
	 * - `idle`: an own piece gets selected, anything else does nothing.
	 * - `selected`: a target plays the move, or starts `promoting`; the same
	 *   piece or any other square clears the selection; another own piece
	 *   gets selected instead.
	 * - `promoting`, or the game is over: does nothing.
	 */
	click(square: Square): void {
		if (
			this.current.kind === "promoting" ||
			this.game.result.kind !== "ongoing"
		) {
			return;
		}
		if (this.current.kind === "selected") {
			this.clickWhileSelected(this.current.from, square);
		} else if (this.isOwnPiece(square)) {
			this.moveTo({ kind: "selected", from: square });
		}
	}

	/** Plays the waiting promotion. Throws unless the state is `promoting`. */
	promote(to: PromotionType): void {
		const waiting = this.requirePromoting();
		const move = this.movesFrom(waiting.from).find(
			(m) =>
				m.kind === "promotion" && m.to === waiting.to && m.promoteTo === to,
		);
		if (move === undefined) {
			throw new Error(`No promotion to ${to} on ${waiting.to.name}`);
		}
		this.game.play(move);
	}

	/**
	 * Gives up the waiting promotion: back to `idle`, nothing is played.
	 * Throws unless the state is `promoting`.
	 */
	cancelPromotion(): void {
		this.requirePromoting();
		this.moveTo(IDLE);
	}

	private clickWhileSelected(from: Square, square: Square): void {
		const move = this.movesFrom(from).find((m) => m.to === square);
		if (move?.kind === "promotion") {
			this.moveTo({ kind: "promoting", from, to: square });
		} else if (move !== undefined) {
			// The game signals, which resets the state and signals from here.
			this.game.play(move);
		} else if (square !== from && this.isOwnPiece(square)) {
			this.moveTo({ kind: "selected", from: square });
		} else {
			this.moveTo(IDLE);
		}
	}

	private moveTo(state: MoveInputState): void {
		this.current = state;
		this.changed.emit();
	}

	private movesFrom(from: Square): readonly Move[] {
		return this.game.legalMoves.filter((move) => move.from === from);
	}

	private isOwnPiece(square: Square): boolean {
		const { board, sideToMove } = this.game.position;
		return board.get(square)?.color === sideToMove;
	}

	private requirePromoting() {
		if (this.current.kind !== "promoting") {
			throw new Error("No promotion is waiting for a piece");
		}
		return this.current;
	}
}
