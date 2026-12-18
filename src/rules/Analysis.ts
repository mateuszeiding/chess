import type { Move } from "../movement/Move";
import type { ClaimableDraw, Outcome } from "./Outcome";

/**
 * Everything the referee says about one position, computed in one call
 * (rules spec, decision 3).
 */
export interface Analysis {
	/**
	 * Moves of the side to move that do not leave its own king attacked.
	 * Also listed after an automatic draw; the game layer decides whether
	 * play continues.
	 */
	readonly legalMoves: readonly Move[];
	/** The king of the side to move is attacked. */
	readonly inCheck: boolean;
	readonly outcome: Outcome;
	/**
	 * A draw the side to move may claim now, or `null`. Only reported while
	 * `outcome` is `ongoing`; when both apply, `threefold-repetition`.
	 */
	readonly claimableDraw: ClaimableDraw | null;
}
