import { describe, expect, it, vi } from "vitest";
import { Square } from "../model/Square";
import type { Move } from "../movement/Move";
import { IllegalMoveError } from "../rules/LegalPosition";
import { gameFrom } from "../testing/game";
import { Game } from "./Game";
import type { GameActionErrorCode } from "./GameActionError";

const FOOLS_MATE = ["f2f3", "e7e5", "g2g4", "d8h4"];
/** Both knights go out and back: the same position again after four moves. */
const SHUFFLE = ["g1f3", "g8f6", "f3g1", "f6g8"];

function legalMove(game: Game, name: string): Move {
	const move = game.legalMoves.find((m) => nameOf(m) === name);
	if (move === undefined) {
		throw new Error(`No legal move ${name}`);
	}
	return move;
}

/** Plays moves named like "e2e4". */
function play(game: Game, ...moves: readonly string[]): void {
	for (const name of moves) {
		game.play(legalMove(game, name));
	}
}

const nameOf = (move: Move) => move.from.name + move.to.name;
const names = (moves: readonly Move[]) => moves.map(nameOf);

function countSignals(game: Game) {
	const listener = vi.fn();
	game.subscribe(listener);
	return listener;
}

function expectRefused(action: () => void, code: GameActionErrorCode): void {
	expect(action).toThrow(expect.objectContaining({ code }));
}

describe("playing", () => {
	it("starts from the initial position", () => {
		const game = new Game();

		expect(game.result).toEqual({ kind: "ongoing" });
		expect(game.legalMoves).toHaveLength(20);
		expect(game.inCheck).toBe(false);
		expect(game.claimableDraw).toBeNull();
		expect(game.canUndo).toBe(false);
		expect(game.canRedo).toBe(false);
		expect(game.position.sideToMove).toBe("white");
	});

	it("starts from a loaded position", () => {
		const game = gameFrom("4k3/8/8/8/8/8/8/R3K3 b - - 0 1");

		expect(game.position.sideToMove).toBe("black");
		expect(game.canUndo).toBe(false);
	});

	it("plays moves and takes them back", () => {
		const game = new Game();
		play(game, "e2e4", "e7e5");

		game.undo();
		expect(names(game.moves)).toEqual(["e2e4"]);
		expect(game.position.sideToMove).toBe("black");

		game.redo();
		expect(names(game.moves)).toEqual(["e2e4", "e7e5"]);
	});

	it("shows its start and the played steps up to the cursor", () => {
		const game = gameFrom("4k3/8/8/8/8/8/8/R3K3 b - - 0 1");
		const start = game.position;
		play(game, "e8e7", "a1a2");
		const afterTwo = game.position;
		expect(game.start.position).toBe(start);
		expect(names(game.steps.map((step) => step.move))).toEqual([
			"e8e7",
			"a1a2",
		]);
		expect(game.steps[1].position.position).toBe(afterTwo);

		game.undo();
		expect(game.steps).toHaveLength(1);
		expect(game.start.position).toBe(start);
	});

	it("ends with checkmate and goes on after undo", () => {
		const game = new Game();
		play(game, ...FOOLS_MATE);

		expect(game.result).toEqual({ kind: "checkmate", winner: "black" });
		expect(game.legalMoves).toEqual([]);
		expect(game.inCheck).toBe(true);

		game.undo();
		expect(game.result).toEqual({ kind: "ongoing" });
		expect(game.position.sideToMove).toBe("black");
		expect(game.legalMoves).not.toEqual([]);
	});

	it("offers no legal moves after an automatic draw", () => {
		const game = gameFrom("4k3/8/8/8/8/8/8/R3K3 w - - 149 100");
		play(game, "a1a2");

		expect(game.result).toEqual({
			kind: "draw",
			reason: "seventy-five-move-rule",
		});
		expect(game.legalMoves).toEqual([]);

		game.undo();
		expect(game.result).toEqual({ kind: "ongoing" });
		expect(game.legalMoves).not.toEqual([]);
	});

	it("counts repetitions up to the cursor", () => {
		const game = new Game();
		play(game, ...SHUFFLE, ...SHUFFLE);
		expect(game.claimableDraw).toBe("threefold-repetition");

		game.undo();
		expect(game.claimableDraw).toBeNull();

		game.redo();
		expect(game.claimableDraw).toBe("threefold-repetition");
	});

	it("ends with a draw at the fifth repetition", () => {
		const game = new Game();
		play(game, ...SHUFFLE, ...SHUFFLE, ...SHUFFLE, ...SHUFFLE);

		expect(game.result).toEqual({
			kind: "draw",
			reason: "fivefold-repetition",
		});
	});

	it("refuses to play after the end", () => {
		const game = new Game();
		const move = legalMove(game, "e2e4");
		play(game, ...FOOLS_MATE);

		expectRefused(() => game.play(move), "game-over");
	});

	it("refuses an illegal move", () => {
		const game = new Game();
		const illegal = { ...legalMove(game, "e2e4"), to: Square.from("e5") };

		expect(() => game.play(illegal)).toThrow(IllegalMoveError);
	});

	it("signals once per change, with the new state visible", () => {
		const game = new Game();
		const seen: number[] = [];
		const stop = game.subscribe(() => seen.push(game.moves.length));

		play(game, "e2e4", "e7e5");
		game.undo();
		game.redo();
		expect(seen).toEqual([1, 2, 1, 2]);

		stop();
		game.undo();
		expect(seen).toEqual([1, 2, 1, 2]);
	});

	it("does not signal or change anything when a call fails", () => {
		const game = new Game();
		const listener = countSignals(game);
		expectRefused(() => game.undo(), "nothing-to-undo");
		expect(listener).not.toHaveBeenCalled();

		const illegal = { ...legalMove(game, "e2e4"), to: Square.from("e5") };
		play(game, "e2e4");
		listener.mockClear();

		expectRefused(() => game.redo(), "nothing-to-redo");
		expect(() => game.play(illegal)).toThrow(IllegalMoveError);
		expect(listener).not.toHaveBeenCalled();
		expect(names(game.moves)).toEqual(["e2e4"]);
		expect(game.canUndo).toBe(true);
	});

	it("keeps the undone moves when a call fails", () => {
		const game = new Game();
		const illegal = { ...legalMove(game, "e2e4"), to: Square.from("e5") };
		play(game, "e2e4", "e7e5");
		game.undo();

		expect(() => game.play(illegal)).toThrow(IllegalMoveError);
		expectRefused(() => game.claimDraw(), "no-claimable-draw");
		expect(game.result).toEqual({ kind: "ongoing" });
		expect(game.canRedo).toBe(true);
		game.redo();
		expect(names(game.moves)).toEqual(["e2e4", "e7e5"]);
	});

	it("shows listeners the new result, not the previous one", () => {
		const game = new Game();
		play(game, ...FOOLS_MATE.slice(0, -1));
		const seen: string[] = [];
		game.subscribe(() => seen.push(game.result.kind));

		play(game, ...FOOLS_MATE.slice(-1));
		game.undo();
		game.redo();
		game.undo();
		game.agreeDraw();
		game.undo();
		expect(seen).toEqual([
			"checkmate",
			"ongoing",
			"checkmate",
			"ongoing",
			"draw",
			"ongoing",
		]);
	});
});

describe("decisions", () => {
	it("resigning makes the opponent win, whoever is to move", () => {
		const first = new Game();
		first.resign("white");
		expect(first.result).toEqual({ kind: "resignation", winner: "black" });

		const second = new Game();
		second.resign("black");
		expect(second.result).toEqual({ kind: "resignation", winner: "white" });
	});

	it("agreeing to a draw ends the game", () => {
		const game = new Game();
		game.agreeDraw();
		expect(game.result).toEqual({ kind: "draw", reason: "agreement" });
	});

	it("claiming records which draw was claimed", () => {
		const repeated = new Game();
		play(repeated, ...SHUFFLE, ...SHUFFLE);
		repeated.claimDraw();
		expect(repeated.result).toEqual({
			kind: "draw",
			reason: "threefold-repetition",
		});

		const fiftyMoves = gameFrom("4k3/8/8/8/8/8/8/R3K3 w - - 100 80");
		fiftyMoves.claimDraw();
		expect(fiftyMoves.result).toEqual({
			kind: "draw",
			reason: "fifty-move-rule",
		});
	});

	it("refuses a claim the rules do not report", () => {
		const game = new Game();
		const listener = countSignals(game);

		expectRefused(() => game.claimDraw(), "no-claimable-draw");
		expect(game.result).toEqual({ kind: "ongoing" });
		expect(listener).not.toHaveBeenCalled();
	});

	it("allows nothing but undo after a decision", () => {
		const game = new Game();
		play(game, ...SHUFFLE, ...SHUFFLE);
		const move = legalMove(game, "e2e4");
		game.agreeDraw();

		expect(game.legalMoves).toEqual([]);
		expect(game.claimableDraw).toBeNull();
		expect(game.canRedo).toBe(false);
		expect(game.canUndo).toBe(true);
		expectRefused(() => game.play(move), "game-over");
		expectRefused(() => game.resign("white"), "game-over");
		expectRefused(() => game.agreeDraw(), "game-over");
		expectRefused(() => game.claimDraw(), "game-over");
		expectRefused(() => game.redo(), "nothing-to-redo");
		expect(game.result).toEqual({ kind: "draw", reason: "agreement" });
	});

	it("still reports check after a decision", () => {
		const game = gameFrom("4k3/8/8/8/8/8/8/4RK2 b - - 0 1");
		game.resign("black");
		expect(game.inCheck).toBe(true);
	});

	it("refuses decisions after checkmate", () => {
		const game = new Game();
		play(game, ...FOOLS_MATE);

		expectRefused(() => game.resign("white"), "game-over");
		expectRefused(() => game.agreeDraw(), "game-over");
		expectRefused(() => game.claimDraw(), "game-over");
		expect(game.result).toEqual({ kind: "checkmate", winner: "black" });
	});

	it("undo withdraws the decision and keeps the last move", () => {
		const game = new Game();
		play(game, "e2e4");
		game.resign("black");

		game.undo();
		expect(game.result).toEqual({ kind: "ongoing" });
		expect(names(game.moves)).toEqual(["e2e4"]);
		expect(game.canRedo).toBe(false);

		game.undo();
		expect(game.moves).toEqual([]);
	});

	it("undo withdraws a decision made before the first move", () => {
		const game = new Game();
		game.agreeDraw();
		expect(game.canUndo).toBe(true);

		game.undo();
		expect(game.result).toEqual({ kind: "ongoing" });
		expect(game.canUndo).toBe(false);
	});

	it("a decision drops the undone moves for good", () => {
		const game = new Game();
		play(game, "e2e4", "e7e5");
		game.undo();
		game.resign("white");
		expect(game.canRedo).toBe(false);
		game.undo();

		expect(names(game.moves)).toEqual(["e2e4"]);
		expect(game.canRedo).toBe(false);
	});

	it("signals once per decision and once when it is withdrawn", () => {
		const game = new Game();
		const listener = countSignals(game);

		game.agreeDraw();
		expect(listener).toHaveBeenCalledTimes(1);
		game.undo();
		expect(listener).toHaveBeenCalledTimes(2);
	});
});

describe("loss on time", () => {
	const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
	const DRAW = { kind: "draw", reason: "timeout-against-lone-king" };

	it.each([
		[START, { kind: "timeout", winner: "black" }],
		["4k3/8/8/8/8/8/8/Q3K3 b - - 0 1", { kind: "timeout", winner: "white" }],
		["4k3/8/8/8/8/8/8/Q3K3 w - - 0 1", DRAW],
	])("the side to move loses unless the opponent cannot win: %s", (fen, result) => {
		const game = gameFrom(fen);
		game.loseOnTime();
		expect(game.result).toEqual(result);
		expect(game.legalMoves).toEqual([]);
	});

	it("drops the undone moves and is withdrawn by undo", () => {
		const game = new Game();
		play(game, "e2e4", "e7e5");
		game.undo();
		const listener = countSignals(game);

		game.loseOnTime();
		expect(listener).toHaveBeenCalledTimes(1);
		game.undo();

		expect(game.result).toEqual({ kind: "ongoing" });
		expect(names(game.moves)).toEqual(["e2e4"]);
		expect(game.canRedo).toBe(false);
	});

	it("is refused after the end", () => {
		const game = new Game();
		game.resign("white");
		const listener = countSignals(game);

		expectRefused(() => game.loseOnTime(), "game-over");
		expect(game.result).toEqual({ kind: "resignation", winner: "black" });
		expect(listener).not.toHaveBeenCalled();
	});
});
