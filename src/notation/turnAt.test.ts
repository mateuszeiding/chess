import { describe, expect, it } from "vitest";
import { LegalPosition } from "../rules/LegalPosition";
import { gameFrom } from "../testing/game";
import { turnAt } from "./turnAt";

describe("turnAt", () => {
	it.each([
		[0, 1, "white"],
		[1, 1, "black"],
		[2, 2, "white"],
	])("counts from the initial position: %i", (played, number, color) => {
		expect(turnAt(LegalPosition.initial(), played)).toEqual({ number, color });
	});

	it.each([
		[0, 12, "black"],
		[1, 13, "white"],
		[2, 13, "black"],
	])("counts on from a loaded position: %i", (played, number, color) => {
		const { start } = gameFrom("4k3/4p3/8/8/8/8/8/4K3 b - - 0 12");
		expect(turnAt(start, played)).toEqual({ number, color });
	});
});
