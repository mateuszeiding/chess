import type { Move } from "../../movement/Move";
import type { LegalPosition } from "../../rules/LegalPosition";
import { GameActionError } from "../GameActionError";

/** A played move and the position it led to. */
interface Step {
	readonly move: Move;
	readonly position: LegalPosition;
}

/**
 * The played moves, the positions they led to, and a cursor showing where we
 * are now (game spec, decision 1). Undo and redo only move the cursor.
 *
 * Knows nothing about results, players' decisions or views.
 */
export class History {
	private readonly start: LegalPosition;
	/** Played steps, followed by the undone ones. */
	private steps: readonly Step[] = [];
	/** How many of `steps` are played; 0 is the start. */
	private cursor = 0;

	/** Starts with `start` as the current position and no moves. */
	constructor(start: LegalPosition) {
		this.start = start;
	}

	/** The position at the cursor. */
	get current(): LegalPosition {
		return this.cursor === 0
			? this.start
			: this.steps[this.cursor - 1].position;
	}

	/**
	 * The positions before `current`, oldest first: exactly the history
	 * `LegalPosition.analyze` expects.
	 */
	get earlier(): readonly LegalPosition[] {
		return [this.start, ...this.played().map((step) => step.position)].slice(
			0,
			-1,
		);
	}

	/** The moves that led from the start to `current`; undone ones are not here. */
	get moves(): readonly Move[] {
		return this.played().map((step) => step.move);
	}

	get canUndo(): boolean {
		return this.cursor > 0;
	}

	get canRedo(): boolean {
		return this.cursor < this.steps.length;
	}

	/** Adds a move and makes `position` current. Drops the undone moves. */
	push(move: Move, position: LegalPosition): void {
		this.steps = [...this.played(), { move, position }];
		this.cursor++;
	}

	/** Throws `GameActionError` (`nothing-to-undo`) at the start. */
	undo(): void {
		if (!this.canUndo) {
			throw new GameActionError("nothing-to-undo");
		}
		this.cursor--;
	}

	/** Throws `GameActionError` (`nothing-to-redo`) when no move was undone. */
	redo(): void {
		if (!this.canRedo) {
			throw new GameActionError("nothing-to-redo");
		}
		this.cursor++;
	}

	/** Forgets the undone moves, so they can no longer be redone. */
	dropUndone(): void {
		this.steps = this.played();
	}

	private played(): readonly Step[] {
		return this.steps.slice(0, this.cursor);
	}
}
