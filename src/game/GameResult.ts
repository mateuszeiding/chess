import type { Color } from "../model/Piece";
import type { ClaimableDraw, Outcome } from "../rules/Outcome";

/**
 * An ending that cannot be read from the position, so it is the only kind of
 * ending the game stores (game spec, decision 3): a player chose it, or the
 * time ran out.
 * - `resignation`: `winner` is the opponent of the player who resigned.
 * - `draw`: both players agreed (`agreement`), or the side to move claimed
 *   the draw the rules reported at that moment, or the side to move ran out
 *   of time against a lone king (`timeout-against-lone-king`).
 * - `timeout`: the side to move ran out of time; `winner` is the opponent.
 */
export type Decision =
	| { readonly kind: "resignation"; readonly winner: Color }
	| { readonly kind: "timeout"; readonly winner: Color }
	| {
			readonly kind: "draw";
			readonly reason:
				| "agreement"
				| "timeout-against-lone-king"
				| ClaimableDraw;
	  };

/**
 * Where the game stands: what the rules say about the position, or the
 * decision that ended it. The game is over when `kind` is not `ongoing`.
 */
export type GameResult = Outcome | Decision;
