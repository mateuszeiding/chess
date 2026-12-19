import type { Game } from "../game/Game";
import type { Color } from "../model/Piece";
import type { LegalPosition } from "../rules/LegalPosition";
import { type Listener, Signal, type Unsubscribe } from "../shared/Signal";
import type { TimeControl } from "./TimeControl";

/** Milliseconds left for each side. */
type Times = Readonly<Record<Color, number>>;

/**
 * A chess clock for one `Game`. It observes the game and calls
 * `game.loseOnTime()`; the game does not know it exists (clock spec,
 * decision 1).
 *
 * - Runs from the moment it is created, for the side to move, until the game
 *   ends; then both times stand still.
 * - A move takes off what the turn took, never below 0, then adds the
 *   increment.
 * - Moves made before it was created took no time.
 * - After undo, redo or a withdrawn decision both sides have the time they
 *   had when the turn now on the board began. After a withdrawn decision the
 *   clock also waits until the next move, undo or redo (decision 3).
 * - Starts nothing in the background: time is computed as "now minus the
 *   start of the turn", and somebody has to call `tick` regularly
 *   (decision 2). Late ticks do not falsify the time.
 */
export class Clock {
	private readonly game: Game;
	private readonly incrementMs: number;
	private readonly now: () => number;
	private readonly changed = new Signal();

	/**
	 * What both sides had when the turn on a position began. Every played move
	 * makes a new `LegalPosition` and redo brings the old one back, so a
	 * position that is not here yet means a new move.
	 */
	private readonly timesAtTurnStart = new WeakMap<LegalPosition, Times>();
	private position: LegalPosition;
	/** The times when the turn began, or the final ones when it is over. */
	private times: Times;
	/** When the turn began; `null` when the clock stands still. */
	private turnBegan: number | null;

	/**
	 * `now` gives the current time in milliseconds from any starting point
	 * and never goes back. Throws `RangeError` when `time` breaks the rules of
	 * `TimeControl`.
	 */
	constructor(game: Game, time: TimeControl, now: () => number) {
		requireValid(time);
		this.game = game;
		this.incrementMs = time.incrementSeconds * 1000;
		this.now = now;

		const initialMs = time.initialSeconds * 1000;
		this.times = { white: initialMs, black: initialMs };
		this.position = currentPosition(game);
		for (const played of [game.start, ...game.steps.map((s) => s.position)]) {
			this.timesAtTurnStart.set(played, this.times);
		}
		this.turnBegan = isOver(game) ? null : now();
		game.subscribe(() => this.gameChanged());
	}

	/**
	 * Calls `listener` after every change of the game and on every `tick`
	 * while the clock runs, after the state is updated; not right away.
	 */
	subscribe(listener: Listener): Unsubscribe {
		return this.changed.subscribe(listener);
	}

	/** Milliseconds `color` has left right now, never below 0. */
	remaining(color: Color): number {
		return this.timesAt(this.now())[color];
	}

	/**
	 * Whose time is going down; `null` when the game is over or the clock
	 * waits after a withdrawn decision.
	 */
	get running(): Color | null {
		return this.turnBegan === null ? null : this.position.position.sideToMove;
	}

	/**
	 * Ends the game if the time of the side to move is out. Never call it from
	 * a listener of the game. Does nothing while the clock stands still.
	 */
	tick(): void {
		const { running } = this;
		if (running === null) {
			return;
		}
		if (this.remaining(running) === 0) {
			// The game signals, which updates this clock and signals from here.
			this.game.loseOnTime();
		} else {
			this.changed.emit();
		}
	}

	private timesAt(now: number): Times {
		if (this.turnBegan === null) {
			return this.times;
		}
		const { sideToMove } = this.position.position;
		const left = this.times[sideToMove] - (now - this.turnBegan);
		return { ...this.times, [sideToMove]: Math.max(0, left) };
	}

	private gameChanged(): void {
		const now = this.now();
		const position = currentPosition(this.game);
		const over = isOver(this.game);
		const known = this.timesAtTurnStart.get(position);
		// Only a decision, made or withdrawn, leaves the position as it was.
		const isDecision = position === this.position;

		if (known === undefined) {
			this.times = this.withIncrement(this.timesAt(now));
			this.timesAtTurnStart.set(position, this.times);
		} else if (over && isDecision) {
			this.times = this.timesAt(now);
		} else {
			this.times = known;
		}
		this.position = position;
		this.turnBegan = over || isDecision ? null : now;
		this.changed.emit();
	}

	/** Adds the increment for the player who has just moved. */
	private withIncrement(times: Times): Times {
		const mover = this.position.position.sideToMove;
		return { ...times, [mover]: times[mover] + this.incrementMs };
	}
}

function currentPosition(game: Game): LegalPosition {
	return game.steps.at(-1)?.position ?? game.start;
}

function isOver(game: Game): boolean {
	return game.result.kind !== "ongoing";
}

function requireValid({ initialSeconds, incrementSeconds }: TimeControl): void {
	if (!Number.isFinite(initialSeconds) || initialSeconds <= 0) {
		throw new RangeError(`Invalid initial time: ${initialSeconds} s`);
	}
	if (!Number.isFinite(incrementSeconds) || incrementSeconds < 0) {
		throw new RangeError(`Invalid increment: ${incrementSeconds} s`);
	}
}
