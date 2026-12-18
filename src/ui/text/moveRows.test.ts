import { describe, expect, it } from "vitest";
import { Game } from "../../game/Game";
import { gameFrom } from "../../game/testing";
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

const rows = (game: Game) => moveRows(game.moves, game.position);

describe("moveRows", () => {
	it("pairs the moves of both sides", () => {
		const game = new Game();
		expect(rows(game)).toEqual([]);

		play(game, "e2e4");
		expect(rows(game)).toEqual([{ number: 1, white: "e2–e4", black: null }]);

		play(game, "e7e5", "g1f3");
		expect(rows(game)).toEqual([
			{ number: 1, white: "e2–e4", black: "e7–e5" },
			{ number: 2, white: "g1–f3", black: null },
		]);
	});

	it("keeps the numbering of a game loaded with Black to move", () => {
		const game = gameFrom("4k3/4p3/8/8/8/8/8/4K3 b - - 0 12");
		const first = { number: 12, white: null, black: "e7–e5" };
		play(game, "e7e5");
		expect(rows(game)).toEqual([first]);

		play(game, "e1e2");
		expect(rows(game)).toEqual([
			first,
			{ number: 13, white: "e1–e2", black: null },
		]);

		game.undo();
		game.undo();
		expect(rows(game)).toEqual([]);
		play(game, "e7e5");
		expect(rows(game)).toEqual([first]);
	});

	it.each([
		["queen", "a7–a8=Q"],
		["rook", "a7–a8=R"],
		["bishop", "a7–a8=B"],
		["knight", "a7–a8=N"],
	])("names the piece of a promotion: %s", (type, text) => {
		const game = gameFrom("4k3/P7/8/8/8/8/8/4K3 w - - 0 1");
		play(game, `a7a8${type}`);
		expect(rows(game)[0].white).toBe(text);
	});
});
