import { describe, expect, it, vi } from "vitest";
import { Game } from "../../game/Game";
import { gameFrom } from "../../game/testing";
import { Piece } from "../../model/Piece";
import { Square, type SquareName } from "../../model/Square";
import { MoveInput } from "./MoveInput";

const PROMOTION = "4k3/P7/8/8/8/8/8/4K3 w - - 0 1";
const CASTLING = "4k3/8/8/8/8/8/8/4K2R w K - 0 1";
const IDLE = { kind: "idle" };

/** A game (from `fen` if given), its input, and a listener on the input. */
function setup(fen?: string) {
	const game = fen === undefined ? new Game() : gameFrom(fen);
	const input = new MoveInput(game);
	const listener = vi.fn();
	input.subscribe(listener);
	return { game, input, listener };
}

function click(input: MoveInput, ...squares: readonly SquareName[]): void {
	for (const name of squares) {
		input.click(Square.from(name));
	}
}

const selected = (name: SquareName) => ({
	kind: "selected",
	from: Square.from(name),
});
const targetNames = (input: MoveInput) =>
	input.targets.map((s) => s.name).sort();
const moveNames = (game: Game) =>
	game.moves.map((m) => m.from.name + m.to.name);

describe("selecting", () => {
	it("starts idle", () => {
		const { input } = setup();
		expect(input.state).toEqual(IDLE);
		expect(input.targets).toEqual([]);
	});

	it("selects an own piece and shows its targets", () => {
		const { input, listener } = setup();
		click(input, "e2");
		expect(input.state).toEqual(selected("e2"));
		expect(targetNames(input)).toEqual(["e3", "e4"]);
		expect(listener).toHaveBeenCalledTimes(1);
	});

	it("selects a piece that cannot move", () => {
		const { input } = setup();
		click(input, "a1");
		expect(input.state).toEqual(selected("a1"));
		expect(input.targets).toEqual([]);
	});

	it("ignores everything but own pieces while idle", () => {
		const { input, listener } = setup();
		click(input, "e7", "e4");
		expect(input.state).toEqual(IDLE);
		expect(listener).not.toHaveBeenCalled();
	});

	it.each(["e2", "e5"] as const)("clears the selection on %s", (second) => {
		const { game, input, listener } = setup();
		click(input, "e2", second);
		expect(input.state).toEqual(IDLE);
		expect(listener).toHaveBeenCalledTimes(2);
		expect(game.moves).toEqual([]);
	});

	it("moves the selection to another own piece", () => {
		const { input } = setup();
		click(input, "e2", "g1");
		expect(input.state).toEqual(selected("g1"));
		expect(targetNames(input)).toEqual(["f3", "h3"]);
	});

	it("clears the selection when the game changes", () => {
		const { game, input, listener } = setup();
		click(input, "e2", "e4", "d7");
		listener.mockClear();
		game.undo();
		expect(input.state).toEqual(IDLE);
		expect(listener).toHaveBeenCalledTimes(1);

		click(input, "e2");
		listener.mockClear();
		game.resign("white");
		expect(input.state).toEqual(IDLE);
		expect(listener).toHaveBeenCalledTimes(1);
	});

	it("ignores clicks after the end", () => {
		const { game, input, listener } = setup();
		game.resign("white");
		listener.mockClear();
		click(input, "e2");
		expect(input.state).toEqual(IDLE);
		expect(listener).not.toHaveBeenCalled();
	});
});

describe("playing", () => {
	it("plays the move on a target square", () => {
		const { game, input, listener } = setup();
		click(input, "e2", "e4");
		expect(moveNames(game)).toEqual(["e2e4"]);
		expect(input.state).toEqual(IDLE);
		expect(listener).toHaveBeenCalledTimes(2);
	});

	it("captures by clicking the enemy piece", () => {
		const { game, input } = setup();
		click(input, "e2", "e4", "d7", "d5", "e4", "d5");
		expect(game.moves.at(-1)?.kind).toBe("capture");
	});

	it("castles with the king's two-square move", () => {
		const { game, input } = setup(CASTLING);
		click(input, "e1", "g1");
		expect(game.moves.at(-1)?.kind).toBe("castling");
	});

	it("selects the rook when it is clicked after the king", () => {
		const { game, input } = setup(CASTLING);
		click(input, "e1", "h1");
		expect(input.state).toEqual(selected("h1"));
		expect(game.moves).toEqual([]);
	});
});

describe("promotion", () => {
	it("waits for the piece before playing", () => {
		const { game, input, listener } = setup(PROMOTION);
		click(input, "a7");
		expect(targetNames(input)).toEqual(["a8"]);

		click(input, "a8");
		expect(input.state).toEqual({
			kind: "promoting",
			from: Square.from("a7"),
			to: Square.from("a8"),
		});
		expect(input.targets).toEqual([]);
		expect(game.moves).toEqual([]);

		input.promote("knight");
		expect(game.position.board.get(Square.from("a8"))).toBe(
			Piece.of("white", "knight"),
		);
		expect(input.state).toEqual(IDLE);
		expect(listener).toHaveBeenCalledTimes(3);
	});

	it("plays nothing when cancelled", () => {
		const { game, input, listener } = setup(PROMOTION);
		click(input, "a7", "a8");
		input.cancelPromotion();
		expect(input.state).toEqual(IDLE);
		expect(game.moves).toEqual([]);
		expect(listener).toHaveBeenCalledTimes(3);

		click(input, "a7");
		expect(input.state).toEqual(selected("a7"));
	});

	it("ignores clicks while waiting for a piece", () => {
		const { input, listener } = setup(PROMOTION);
		click(input, "a7", "a8", "e1");
		expect(input.state.kind).toBe("promoting");
		expect(listener).toHaveBeenCalledTimes(2);
	});

	it("refuses to promote or cancel when nothing waits", () => {
		const { input } = setup(PROMOTION);
		expect(() => input.promote("queen")).toThrow("promotion");
		expect(() => input.cancelPromotion()).toThrow("promotion");
	});
});
