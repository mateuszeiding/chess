import { describe, expect, it } from "vitest";
import { PIECE_COLOR } from "../pieces/enums";
import { Position } from "./Position";

describe("Position.getOffset", () => {
	it("moves down the board for black", () => {
		const offset = new Position(3, 3).getOffset(
			{ x: 1, y: 1 },
			PIECE_COLOR.Black,
		);

		expect(offset).toEqual(new Position(4, 4));
	});

	it("mirrors the vertical direction for white", () => {
		const offset = new Position(3, 3).getOffset(
			{ x: 1, y: 1 },
			PIECE_COLOR.White,
		);

		expect(offset).toEqual(new Position(4, 2));
	});
});
