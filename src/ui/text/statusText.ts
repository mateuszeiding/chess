import type { GameResult } from "../../game/GameResult";
import { type Color, opposite } from "../../model/Piece";
import { colorName } from "./colorName";

type DrawReason = Exclude<
	Extract<GameResult, { kind: "draw" }>["reason"],
	"timeout-against-lone-king"
>;

const DRAW_REASONS: Record<DrawReason, string> = {
	stalemate: "stalemate",
	"insufficient-material": "insufficient material",
	"fivefold-repetition": "fivefold repetition",
	"seventy-five-move-rule": "seventy-five-move rule",
	agreement: "agreement",
	"threefold-repetition": "threefold repetition",
	"fifty-move-rule": "fifty-move rule",
};

/**
 * One line about where the game stands:
 * - ongoing: "White to move", with check "White to move – check";
 * - checkmate: "Checkmate – Black wins";
 * - resignation: "White resigned – Black wins";
 * - draw: "Draw – " and the reason: "stalemate", "insufficient material",
 *   "fivefold repetition", "seventy-five-move rule", "agreement",
 *   "threefold repetition" or "fifty-move rule";
 * - timeout: "White lost on time – Black wins", and against a lone king
 *   "Draw – White ran out of time, Black has only a king"; the side to move
 *   is the one out of time.
 */
export function statusText(
	result: GameResult,
	sideToMove: Color,
	inCheck: boolean,
): string {
	switch (result.kind) {
		case "ongoing":
			return `${colorName(sideToMove)} to move${inCheck ? " – check" : ""}`;
		case "checkmate":
			return `Checkmate – ${colorName(result.winner)} wins`;
		case "resignation":
			return `${colorName(opposite(result.winner))} resigned – ${colorName(result.winner)} wins`;
		case "timeout":
			return `${colorName(opposite(result.winner))} lost on time – ${colorName(result.winner)} wins`;
		case "draw":
			if (result.reason === "timeout-against-lone-king") {
				return `Draw – ${colorName(sideToMove)} ran out of time, ${colorName(opposite(sideToMove))} has only a king`;
			}
			return `Draw – ${DRAW_REASONS[result.reason]}`;
	}
}
