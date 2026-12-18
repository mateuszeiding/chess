import { beforeEach, describe, expect, it } from "vitest";
import { LegalPosition } from "../../rules/LegalPosition";
import { History } from "./History";

describe("History", () => {
	const start = LegalPosition.initial();
	let history: History;

	beforeEach(() => {
		history = new History(start);
	});

	/** Plays the move named like "e2e4"; returns the position it leads to. */
	function push(name: string): LegalPosition {
		const move = history.current
			.analyze([])
			.legalMoves.find((m) => m.from.name + m.to.name === name);
		if (move === undefined) {
			throw new Error(`No legal move ${name}`);
		}
		const next = history.current.play(move);
		history.push(move, next);
		return next;
	}

	const moveNames = () => history.moves.map((m) => m.from.name + m.to.name);

	it("starts at the given position", () => {
		expect(history.current).toBe(start);
		expect(history.earlier).toEqual([]);
		expect(history.moves).toEqual([]);
		expect(history.canUndo).toBe(false);
		expect(history.canRedo).toBe(false);
	});

	it("moves forward with push", () => {
		const p1 = push("e2e4");
		const p2 = push("e7e5");

		expect(history.current).toBe(p2);
		expect(history.earlier).toHaveLength(2);
		expect(history.earlier[0]).toBe(start);
		expect(history.earlier[1]).toBe(p1);
		expect(moveNames()).toEqual(["e2e4", "e7e5"]);
		expect(history.canUndo).toBe(true);
	});

	it("undo and redo move the cursor", () => {
		const p1 = push("e2e4");
		const p2 = push("e7e5");

		history.undo();
		expect(history.current).toBe(p1);
		expect(history.earlier).toHaveLength(1);
		expect(history.earlier[0]).toBe(start);
		expect(moveNames()).toEqual(["e2e4"]);
		expect(history.canRedo).toBe(true);

		history.redo();
		expect(history.current).toBe(p2);
		expect(history.canRedo).toBe(false);
	});

	it("push after undo drops the undone moves", () => {
		push("e2e4");
		push("e7e5");
		history.undo();
		push("c7c5");

		expect(moveNames()).toEqual(["e2e4", "c7c5"]);
		expect(history.canRedo).toBe(false);
	});

	it("dropUndone forgets only the undone moves", () => {
		push("e2e4");
		push("e7e5");
		history.undo();
		history.dropUndone();

		expect(moveNames()).toEqual(["e2e4"]);
		expect(history.canRedo).toBe(false);
		expect(history.canUndo).toBe(true);
	});

	it("throws when there is nothing to undo or redo", () => {
		expect(() => history.undo()).toThrow(
			expect.objectContaining({ code: "nothing-to-undo" }),
		);
		expect(() => history.redo()).toThrow(
			expect.objectContaining({ code: "nothing-to-redo" }),
		);
		expect(history.current).toBe(start);
	});
});
