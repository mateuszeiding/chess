import type { Move } from "../../movement/Move";
import type { LegalPosition } from "../../rules/LegalPosition";
import { GameActionError } from "../GameActionError";
import type { Step } from "../Step";

/**
 * The played moves, the positions they led to, and a cursor showing where we
 * are now (game spec, decision 1). Undo and redo only move the cursor.
 *
 * Knows nothing about results, players' decisions or views.
 */
export class History {
	/** The position before the first move. */
	readonly start: LegalPosition;
	/** Played steps, followed by the undone ones. */
	private line: readonly Step[] = [];
	/** How many steps of `line` are played; 0 is the start. */
	private cursor = 0;

	/** Starts with `start` as the current position and no moves. */
	constructor(start: LegalPosition) {
		this.start = start;
	}

	/** The position at the cursor. */
	get current(): LegalPosition {
		return this.cursor === 0 ? this.start : this.line[this.cursor - 1].position;
	}

	/**
	 * The positions before `current`, oldest first: exactly the history
	 * `LegalPosition.analyze` expects.
	 */
	get earlier(): readonly LegalPosition[] {
		return [this.start, ...this.steps.map((step) => step.position)].slice(
			0,
			-1,
		);
	}

	/** The played steps, from the first to the one that led to `current`. */
	get steps(): readonly Step[] {
		return this.line.slice(0, this.cursor);
	}

	/** The moves that led from the start to `current`; undone ones are not here. */
	get moves(): readonly Move[] {
		return this.steps.map((step) => step.move);
	}

	get canUndo(): boolean {
		return this.cursor > 0;
	}

	get canRedo(): boolean {
		return this.cursor < this.line.length;
	}

	/** Adds a move and makes `position` current. Drops the undone moves. */
	push(move: Move, position: LegalPosition): void {
		this.line = [...this.steps, { move, position }];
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
		this.line = this.steps;
	}
}
