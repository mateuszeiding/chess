import { describe, expect, it, vi } from "vitest";
import { Game } from "../game/Game";
import { gameFrom } from "../testing/game";
import { Clock } from "./Clock";
import type { TimeControl } from "./TimeControl";

const FIVE_PLUS_THREE = { initialSeconds: 300, incrementSeconds: 3 };

/** A game with a clock whose time is set by the test, in seconds. */
function timed(time: TimeControl = FIVE_PLUS_THREE, game = new Game()) {
	// Not 0, so that a forgotten starting point shows.
	const origin = 1_000;
	let seconds = origin;
	const clock = new Clock(game, time, () => seconds * 1000);
	return {
		game,
		clock,
		at(since: number): void {
			seconds = origin + since;
		},
		/** Seconds left for White and Black. */
		left: () => [
			clock.remaining("white") / 1000,
			clock.remaining("black") / 1000,
		],
	};
}

/** Plays moves named like "e2e4". */
function play(game: Game, ...names: readonly string[]): void {
	for (const name of names) {
		const move = game.legalMoves.find((m) => m.from.name + m.to.name === name);
		if (move === undefined) {
			throw new Error(`No legal move ${name}`);
		}
		game.play(move);
	}
}

describe("running", () => {
	it("runs for the side to move from the start", () => {
		const { clock, at, left } = timed();
		expect(left()).toEqual([300, 300]);
		at(10);
		expect(left()).toEqual([290, 300]);
		expect(clock.running).toBe("white");
	});

	it("starts with Black in a position with Black to move", () => {
		const game = gameFrom("4k3/4p3/8/8/8/8/8/4K3 b - - 0 12");
		const { clock, at, left } = timed(FIVE_PLUS_THREE, game);
		at(10);
		expect(left()).toEqual([300, 290]);
		expect(clock.running).toBe("black");
	});

	it("gives no increment for undoing a move made before it started", () => {
		const game = new Game();
		play(game, "e2e4", "e7e5");
		const { at, left } = timed(FIVE_PLUS_THREE, game);
		at(10);
		game.undo();
		expect(left()).toEqual([300, 300]);
	});

	it("stands still in a game that is already over", () => {
		const stalemate = gameFrom("7k/5Q2/8/8/8/8/8/K7 b - - 0 1");
		const { clock, at, left } = timed(FIVE_PLUS_THREE, stalemate);
		at(10);
		expect(left()).toEqual([300, 300]);
		expect(clock.running).toBeNull();
	});

	it("a move takes the time of the turn and adds the increment", () => {
		const { game, clock, at, left } = timed();
		at(40);
		play(game, "e2e4");
		expect(left()).toEqual([263, 300]);
		expect(clock.running).toBe("black");
		at(50);
		expect(left()).toEqual([263, 290]);
	});

	it("a move after the time is out still counts", () => {
		const { game, at, left } = timed({
			initialSeconds: 60,
			incrementSeconds: 3,
		});
		at(70);
		play(game, "e2e4");
		expect(game.result).toEqual({ kind: "ongoing" });
		expect(left()).toEqual([3, 60]);
	});
});

describe("the end", () => {
	it("comes when the time is out, not before", () => {
		const { game, clock, at, left } = timed();
		at(299.999);
		clock.tick();
		expect(game.result).toEqual({ kind: "ongoing" });
		at(300);
		clock.tick();
		expect(game.result).toEqual({ kind: "timeout", winner: "black" });
		expect(left()).toEqual([0, 300]);
		expect(clock.running).toBeNull();
	});

	it("a late tick ends the game once and costs the other side nothing", () => {
		const { game, clock, at, left } = timed();
		at(1000);
		clock.tick();
		at(2000);
		clock.tick();
		expect(game.result).toEqual({ kind: "timeout", winner: "black" });
		expect(left()).toEqual([0, 300]);
	});

	it("stops both times after a decision", () => {
		const { game, clock, at, left } = timed();
		at(10);
		game.resign("white");
		at(100);
		expect(left()).toEqual([290, 300]);
		expect(clock.running).toBeNull();
	});

	it("stops both times after checkmate", () => {
		const { game, clock, at, left } = timed();
		play(game, "f2f3", "e7e5", "g2g4");
		at(10);
		play(game, "d8h4");
		at(100);
		expect(left()).toEqual([306, 296]);
		expect(clock.running).toBeNull();
	});
});

describe("undo and redo", () => {
	it("undo gives the time back", () => {
		const { game, clock, at, left } = timed();
		at(40);
		play(game, "e2e4");
		at(45);
		game.undo();
		expect(left()).toEqual([300, 300]);
		expect(clock.running).toBe("white");
		at(50);
		expect(left()).toEqual([295, 300]);
	});

	it("redo brings the times after the move back", () => {
		const { game, clock, at, left } = timed();
		at(40);
		play(game, "e2e4");
		at(45);
		game.undo();
		at(60);
		game.redo();
		expect(left()).toEqual([263, 300]);
		expect(clock.running).toBe("black");
		at(61);
		expect(left()).toEqual([263, 299]);
	});

	it("a move played again after undo costs time again", () => {
		const { game, at, left } = timed();
		at(40);
		play(game, "e2e4");
		at(45);
		game.undo();
		at(55);
		play(game, "e2e4");
		expect(left()).toEqual([293, 300]);
	});

	it("goes back several moves, also from checkmate", () => {
		const { game, at, left } = timed();
		at(10);
		play(game, "f2f3");
		at(30);
		play(game, "e7e5");
		play(game, "g2g4", "d8h4");
		game.undo();
		game.undo();
		expect(left()).toEqual([293, 283]);
		game.redo();
		game.redo();
		at(100);
		expect(left()).toEqual([296, 286]);
	});

	it("waits after a withdrawn decision until the next move", () => {
		const { game, clock, at, left } = timed();
		at(10);
		game.resign("white");
		at(20);
		game.undo();
		expect(left()).toEqual([300, 300]);
		expect(clock.running).toBeNull();
		at(50);
		play(game, "e2e4");
		expect(left()).toEqual([303, 300]);
		expect(clock.running).toBe("black");
		at(55);
		expect(left()).toEqual([303, 295]);
	});

	it("gives time to take moves back after a loss in a short last turn", () => {
		const { game, clock, at, left } = timed({
			initialSeconds: 60,
			incrementSeconds: 0,
		});
		at(59.5);
		play(game, "e2e4", "e7e5");
		at(60);
		clock.tick();
		expect(game.result).toEqual({ kind: "timeout", winner: "black" });

		game.undo();
		at(100);
		clock.tick();
		expect(game.result).toEqual({ kind: "ongoing" });
		expect(left()).toEqual([0.5, 60]);

		game.undo();
		expect(clock.running).toBe("black");
		game.undo();
		expect(left()).toEqual([60, 60]);
		expect(clock.running).toBe("white");
	});
});

describe("listeners", () => {
	it("hear every change of the game and every tick while it runs", () => {
		const { game, clock, at } = timed();
		const seen: (string | null)[] = [];
		clock.subscribe(() => seen.push(clock.running));

		play(game, "e2e4");
		expect(seen).toEqual(["black"]);
		clock.tick();
		expect(seen).toEqual(["black", "black"]);
		at(300);
		clock.tick();
		expect(seen).toEqual(["black", "black", null]);
		clock.tick();
		expect(seen).toHaveLength(3);
	});

	it("can leave", () => {
		const { clock } = timed();
		const listener = vi.fn();
		clock.subscribe(listener)();
		clock.tick();
		expect(listener).not.toHaveBeenCalled();
	});
});

describe("time control", () => {
	it.each([
		[0, 0],
		[-1, 0],
		[Number.NaN, 0],
		[Number.POSITIVE_INFINITY, 0],
		[300, -1],
		[300, Number.NaN],
		[300, Number.POSITIVE_INFINITY],
	])("rejects %d+%d", (initialSeconds, incrementSeconds) => {
		expect(() => timed({ initialSeconds, incrementSeconds })).toThrow(
			RangeError,
		);
	});
});
