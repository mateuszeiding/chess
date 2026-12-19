/**
 * Why a call on `Game` was not allowed.
 * - `game-over`: `play`, `resign`, `agreeDraw`, `claimDraw` or `loseOnTime`
 *   after the end.
 * - `no-claimable-draw`: `claimDraw` while `claimableDraw` is `null`.
 * - `nothing-to-undo` / `nothing-to-redo`: `canUndo` / `canRedo` is `false`.
 */
export type GameActionErrorCode =
	| "game-over"
	| "no-claimable-draw"
	| "nothing-to-undo"
	| "nothing-to-redo";

/**
 * A call that the state of the game does not allow: a programmer error,
 * because the caller can check first. (An illegal move throws
 * `IllegalMoveError` from the rules instead.)
 */
export class GameActionError extends Error {
	readonly code: GameActionErrorCode;

	constructor(code: GameActionErrorCode) {
		super(`Action not allowed: ${code}`);
		this.code = code;
	}
}
