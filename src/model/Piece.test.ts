import { describe, expect, it } from "vitest";
import { opposite, Piece } from "./Piece";

describe("Piece", () => {
	it("interns pieces", () => {
		expect(Piece.of("white", "rook")).toBe(Piece.of("white", "rook"));
		expect(Piece.of("white", "rook")).not.toBe(Piece.of("black", "rook"));
		expect(Piece.of("black", "queen")).toMatchObject({
			color: "black",
			type: "queen",
		});
	});

	it("gives the opposite colour", () => {
		expect(opposite("white")).toBe("black");
		expect(opposite("black")).toBe("white");
	});
});
