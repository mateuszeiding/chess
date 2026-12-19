import { type Color, opposite } from "../model/Piece";
import type { Position } from "../model/Position";
import type { Move } from "../movement/Move";
import type { Analysis } from "../rules/Analysis";
import { LegalPosition } from "../rules/LegalPosition";
import type { ClaimableDraw } from "../rules/Outcome";
import { type Listener, Signal, type Unsubscribe } from "../shared/Signal";
import { GameActionError } from "./GameActionError";
import type { Decision, GameResult } from "./GameResult";
import { History } from "./parts/History";
import type { Step } from "./Step";

/**
 * One game from start to end, and the only object the UI talks to (a small
 * Facade). It is mutable: "now" lives here and nowhere else. Everything below
 * it is immutable.
 *
 * Composed of `History` and `Signal` (game spec, decision 6); this class adds
 * the rules of play:
 * - A call that is not allowed throws and changes nothing: no signal.
 * - Every successful change signals exactly once, after the state is updated.
 * - While a decision stands, nothing can be played or redone.
 *
 * A new game is a new object; there is no reset.
 */
export class Game {
	private readonly history: History;
	private readonly changed = new Signal();
	/** The only stored ending; all others come from the position. */
	private decision: Decision | null = null;
	/** The analysis of the current position, computed on first use. */
	private cachedAnalysis: Analysis | null = null;

	/** A loaded position has no past: repetitions count from it. */
	constructor(start: LegalPosition = LegalPosition.initial()) {
		this.history = new History(start);
	}

	/**
	 * Calls `listener` after every change, not right away. Listeners read the
	 * new state from the game; they must not change the game.
	 */
	subscribe(listener: Listener): Unsubscribe {
		return this.changed.subscribe(listener);
	}

	get position(): Position {
		return this.history.current.position;
	}

	/** The position the game started from. */
	get start(): LegalPosition {
		return this.history.start;
	}

	/** The moves played so far with the positions they led to; no undone ones. */
	get steps(): readonly Step[] {
		return this.history.steps;
	}

	/** The moves played so far, without undone ones. */
	get moves(): readonly Move[] {
		return this.history.moves;
	}

	/** Moves that may be played now; empty when the game is over. */
	get legalMoves(): readonly Move[] {
		return this.isOver ? [] : this.analysis().legalMoves;
	}

	/** The king of the side to move is attacked; true after checkmate too. */
	get inCheck(): boolean {
		return this.analysis().inCheck;
	}

	/** The draw `claimDraw` would claim, or `null`; `null` when the game is over. */
	get claimableDraw(): ClaimableDraw | null {
		return this.isOver ? null : this.analysis().claimableDraw;
	}

	get result(): GameResult {
		return this.decision ?? this.analysis().outcome;
	}

	/** There is a decision to withdraw or a move to take back. */
	get canUndo(): boolean {
		return this.decision !== null || this.history.canUndo;
	}

	/** Always `false` while a decision stands. */
	get canRedo(): boolean {
		return this.history.canRedo;
	}

	/**
	 * Plays a move taken from `legalMoves`. Drops the undone moves. Throws
	 * `GameActionError` (`game-over`) or `IllegalMoveError`.
	 */
	play(move: Move): void {
		this.requireOngoing();
		this.history.push(move, this.history.current.play(move));
		this.positionChanged();
	}

	/**
	 * Withdraws the decision if there is one, and leaves the last move in
	 * place; otherwise takes back the last move, also after checkmate or an
	 * automatic draw. Throws `GameActionError` (`nothing-to-undo`).
	 */
	undo(): void {
		if (this.decision !== null) {
			this.decision = null;
			this.changed.emit();
			return;
		}
		this.history.undo();
		this.positionChanged();
	}

	/**
	 * Plays the last undone move again. A withdrawn decision does not come
	 * back. Throws `GameActionError` (`nothing-to-redo`).
	 */
	redo(): void {
		this.history.redo();
		this.positionChanged();
	}

	/**
	 * `color` gives up and the opponent wins, whoever is to move. Drops the
	 * undone moves. Throws `GameActionError` (`game-over`).
	 */
	resign(color: Color): void {
		this.end({ kind: "resignation", winner: opposite(color) });
	}

	/**
	 * Records that both players agreed to a draw; asking them is the UI's job
	 * (decision 4). Drops the undone moves. Throws `GameActionError`
	 * (`game-over`).
	 */
	agreeDraw(): void {
		this.end({ kind: "draw", reason: "agreement" });
	}

	/**
	 * The side to move claims `claimableDraw`; no consent is needed. Drops
	 * the undone moves. Throws `GameActionError` (`game-over` or
	 * `no-claimable-draw`).
	 */
	claimDraw(): void {
		this.requireOngoing();
		const reason = this.claimableDraw;
		if (reason === null) {
			throw new GameActionError("no-claimable-draw");
		}
		this.end({ kind: "draw", reason });
	}

	/**
	 * The side to move is out of time: the opponent wins, or it is a draw
	 * when the opponent cannot win (`LegalPosition.canWin`; clock spec,
	 * decision 4). The game does not measure time, it trusts the caller.
	 * Drops the undone moves. Throws `GameActionError` (`game-over`).
	 */
	loseOnTime(): void {
		const opponent = opposite(this.position.sideToMove);
		this.end(
			this.history.current.canWin(opponent)
				? { kind: "timeout", winner: opponent }
				: { kind: "draw", reason: "timeout-against-lone-king" },
		);
	}

	/** What the rules say about the current position, given its history. */
	private analysis(): Analysis {
		this.cachedAnalysis ??= this.history.current.analyze(this.history.earlier);
		return this.cachedAnalysis;
	}

	private get isOver(): boolean {
		return this.result.kind !== "ongoing";
	}

	private requireOngoing(): void {
		if (this.isOver) {
			throw new GameActionError("game-over");
		}
	}

	private end(decision: Decision): void {
		this.requireOngoing();
		this.history.dropUndone();
		this.decision = decision;
		this.changed.emit();
	}

	private positionChanged(): void {
		this.cachedAnalysis = null;
		this.changed.emit();
	}
}
