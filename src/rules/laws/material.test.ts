import { describe, expect, it } from "vitest";
import { position } from "../../testing/position";
import { hasLoneKing, isInsufficientMaterial } from "./material";

function insufficient(placement: string): boolean {
	return isInsufficientMaterial(position(`${placement} w - - 0 1`).board);
}

describe("isInsufficientMaterial", () => {
	it.each([
		["king against king", "4k3/8/8/8/8/8/8/4K3"],
		["king and bishop against king", "4k3/8/8/8/8/8/8/2B1K3"],
		["king and knight against king", "4k3/8/8/8/8/8/8/1N2K3"],
		["bishops of both sides on dark squares", "5b2/4k3/8/8/8/8/8/2B1K3"],
		["two white bishops on dark squares", "4k3/8/8/8/8/4B3/8/2B1K3"],
	])("is true for %s", (_name, placement) => {
		expect(insufficient(placement)).toBe(true);
	});

	it.each([
		["bishops on opposite colours", "2b1k3/8/8/8/8/8/8/2B1K3"],
		["two knights", "4k3/8/8/8/8/8/8/1N2KN2"],
		["bishop against knight", "4k1n1/8/8/8/8/8/8/2B1K3"],
		["knight against knight", "4k1n1/8/8/8/8/8/8/1N2K3"],
		["a pawn", "4k3/8/8/8/8/8/4P3/4K3"],
		["a rook", "4k3/8/8/8/8/8/8/R3K3"],
		["a queen", "4k3/8/8/8/8/8/8/3QK3"],
	])("is false with %s", (_name, placement) => {
		expect(insufficient(placement)).toBe(false);
	});
});

describe("hasLoneKing", () => {
	it.each([
		["4k3/8/8/8/8/8/8/Q3K3", false, true],
		["4k3/8/8/8/8/8/4P3/4K3", false, true],
		["1n2k3/8/8/8/8/8/8/4K3", true, false],
	])("looks at one side only: %s", (placement, white, black) => {
		const { board } = position(`${placement} w - - 0 1`);
		expect(hasLoneKing(board, "white")).toBe(white);
		expect(hasLoneKing(board, "black")).toBe(black);
	});
});
