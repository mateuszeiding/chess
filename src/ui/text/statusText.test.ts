import { describe, expect, it } from "vitest";
import type { GameResult } from "../../game/GameResult";
import { statusText } from "./statusText";

describe("statusText", () => {
	it.each([
		["white", false, "White to move"],
		["black", false, "Black to move"],
		["white", true, "White to move – check"],
		["black", true, "Black to move – check"],
	] as const)("ongoing, %s to move, check: %s", (side, inCheck, text) => {
		expect(statusText({ kind: "ongoing" }, side, inCheck)).toBe(text);
	});

	it.each<[GameResult, string]>([
		[{ kind: "checkmate", winner: "white" }, "Checkmate – White wins"],
		[{ kind: "checkmate", winner: "black" }, "Checkmate – Black wins"],
		[{ kind: "resignation", winner: "white" }, "Black resigned – White wins"],
		[{ kind: "resignation", winner: "black" }, "White resigned – Black wins"],
		[{ kind: "draw", reason: "stalemate" }, "Draw – stalemate"],
		[
			{ kind: "draw", reason: "insufficient-material" },
			"Draw – insufficient material",
		],
		[
			{ kind: "draw", reason: "fivefold-repetition" },
			"Draw – fivefold repetition",
		],
		[
			{ kind: "draw", reason: "seventy-five-move-rule" },
			"Draw – seventy-five-move rule",
		],
		[{ kind: "draw", reason: "agreement" }, "Draw – agreement"],
		[
			{ kind: "draw", reason: "threefold-repetition" },
			"Draw – threefold repetition",
		],
		[{ kind: "draw", reason: "fifty-move-rule" }, "Draw – fifty-move rule"],
		[{ kind: "timeout", winner: "black" }, "White lost on time – Black wins"],
		[
			{ kind: "draw", reason: "timeout-against-lone-king" },
			"Draw – White ran out of time, Black has only a king",
		],
	])("ended: %o", (result, text) => {
		expect(statusText(result, "white", true)).toBe(text);
	});
});
