import { describe, expect, it } from "vitest";
import { Game } from "../../game/Game";
import { gameFrom } from "../../testing/game";
import { moveRows } from "./moveRows";

/** Plays moves named like "e2e4" or "a7a8knight". */
function play(game: Game, ...names: readonly string[]): void {
	for (const name of names) {
		const move = game.legalMoves.find(
			(m) =>
				m.from.name +
					m.to.name +
					(m.kind === "promotion" ? m.promoteTo : "") ===
				name,
		);
		if (move === undefined) {
			throw new Error(`No legal move ${name}`);
		}
		game.play(move);
	}
}

const rows = (game: Game) => moveRows(game.start, game.steps);

describe("moveRows", () => {
	it("pairs the moves of both sides", () => {
		const game = new Game();
		expect(rows(game)).toEqual([]);

		play(game, "e2e4");
		expect(rows(game)).toEqual([{ number: 1, white: "e4", black: null }]);

		play(game, "e7e5", "g1f3");
		expect(rows(game)).toEqual([
			{ number: 1, white: "e4", black: "e5" },
			{ number: 2, white: "Nf3", black: null },
		]);
	});

	it("writes every move as seen from the position before it", () => {
		const game = new Game();
		play(game, "g1f3", "a7a6", "d2d3", "b7b6", "b1d2");
		expect(rows(game)[2].white).toBe("Nbd2");
	});

	it("keeps the numbering of a game loaded with Black to move", () => {
		const game = gameFrom("4k3/4p3/8/8/8/8/8/4K3 b - - 0 12");
		const first = { number: 12, white: null, black: "e5" };
		play(game, "e7e5");
		expect(rows(game)).toEqual([first]);

		play(game, "e1e2");
		expect(rows(game)).toEqual([
			first,
			{ number: 13, white: "Ke2", black: null },
		]);

		game.undo();
		game.undo();
		expect(rows(game)).toEqual([]);
		play(game, "e7e5");
		expect(rows(game)).toEqual([first]);
	});

	it.each([
		["queen", "a8=Q+"],
		["rook", "a8=R+"],
		["bishop", "a8=B"],
		["knight", "a8=N"],
	])("names the piece of a promotion: %s", (type, text) => {
		const game = gameFrom("4k3/P7/8/8/8/8/8/4K3 w - - 0 1");
		play(game, `a7a8${type}`);
		expect(rows(game)[0].white).toBe(text);
	});
});
