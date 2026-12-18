import type { Color } from "../model/Piece";

/**
 * Draws that end the game on their own (rules spec, decision 2).
 * - `stalemate`: no check and no legal move.
 * - `insufficient-material`: one of the cases in "Chess rules" of the spec.
 * - `fivefold-repetition`: the same position occurred five times.
 * - `seventy-five-move-rule`: `halfmoveClock >= 150`.
 */
export type DrawReason =
	| "stalemate"
	| "insufficient-material"
	| "fivefold-repetition"
	| "seventy-five-move-rule";

/**
 * Draws a player may claim but that do not end the game on their own
 * (rules spec, decision 2). Claiming is done in the game layer.
 * - `threefold-repetition`: the same position occurred three times.
 * - `fifty-move-rule`: `halfmoveClock >= 100`.
 */
export type ClaimableDraw = "threefold-repetition" | "fifty-move-rule";

/**
 * Where the game stands. When several apply, precedence is: checkmate,
 * stalemate, insufficient material, fivefold repetition, seventy-five-move
 * rule. Only checkmate changes the result; among draws the order picks the
 * reported reason.
 */
export type Outcome =
	| { readonly kind: "ongoing" }
	/** `winner` is the side that is not to move. */
	| { readonly kind: "checkmate"; readonly winner: Color }
	| { readonly kind: "draw"; readonly reason: DrawReason };
