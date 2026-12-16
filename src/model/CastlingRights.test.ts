import { describe, expect, it } from "vitest";
import { CastlingRights } from "./CastlingRights";

describe("CastlingRights", () => {
	it("ALL allows everything and NONE nothing", () => {
		expect(CastlingRights.ALL.has("black", "queenside")).toBe(true);
		expect(CastlingRights.NONE.has("white", "kingside")).toBe(false);
	});

	it("reads each flag independently", () => {
		const rights = CastlingRights.of({
			whiteKingside: true,
			whiteQueenside: false,
			blackKingside: false,
			blackQueenside: true,
		});

		expect(rights.has("white", "kingside")).toBe(true);
		expect(rights.has("white", "queenside")).toBe(false);
		expect(rights.has("black", "kingside")).toBe(false);
		expect(rights.has("black", "queenside")).toBe(true);
	});
});
