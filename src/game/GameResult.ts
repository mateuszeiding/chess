import type { Color } from "../model/Piece";
import type { ClaimableDraw, Outcome } from "../rules/Outcome";

/**
 * An ending a player chose. It cannot be read from the position, so it is
 * the only kind of ending the game stores (game spec, decision 3).
 * - `resignation`: `winner` is the opponent of the player who resigned.
 * - `draw`: both players agreed (`agreement`), or the side to move claimed
 *   the draw the rules reported at that moment.
 */
export type Decision =
	| { readonly kind: "resignation"; readonly winner: Color }
	| { readonly kind: "draw"; readonly reason: "agreement" | ClaimableDraw };

/**
 * Where the game stands: what the rules say about the position, or what a
 * player decided. The game is over when `kind` is not `ongoing`.
 */
export type GameResult = Outcome | Decision;
