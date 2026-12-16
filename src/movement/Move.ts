import type { CastlingSide } from "../model/CastlingRights";
import type { Color, Piece } from "../model/Piece";
import type { Square } from "../model/Square";

export const PROMOTION_TYPES = ["queen", "rook", "bishop", "knight"] as const;
export type PromotionType = (typeof PROMOTION_TYPES)[number];

/**
 * One move, as a value that describes the whole change on its own: no outside
 * information is needed to understand it (movement spec, decision 1).
 *
 * - A union of kinds; code that handles moves switches on `kind` and the
 *   compiler checks that no kind is forgotten.
 * - Every kind has `from` and `to`, so the UI can match a click to moves
 *   without knowing kinds. For castling they are the king's squares.
 * - `piece` is the piece that moves (for a promotion: the pawn).
 */
export type Move =
	| QuietMove
	| CaptureMove
	| DoubleStepMove
	| EnPassantMove
	| CastlingMove
	| PromotionMove;

/** A move to an empty square that is none of the special kinds below. */
export interface QuietMove {
	readonly kind: "quiet";
	readonly from: Square;
	readonly to: Square;
	readonly piece: Piece;
}

/** A move onto an enemy piece, which is removed. Not a pawn reaching the last rank. */
export interface CaptureMove {
	readonly kind: "capture";
	readonly from: Square;
	readonly to: Square;
	readonly piece: Piece;
	readonly captured: Piece;
}

/** A pawn's two-square step from its start rank. */
export interface DoubleStepMove {
	readonly kind: "double-step";
	readonly from: Square;
	readonly to: Square;
	readonly piece: Piece;
}

/**
 * A pawn capturing a pawn that just made a double step. `to` is the en
 * passant square; the captured pawn stands on `capturedOn`, beside `from`.
 */
export interface EnPassantMove {
	readonly kind: "en-passant";
	readonly from: Square;
	readonly to: Square;
	readonly piece: Piece;
	readonly capturedOn: Square;
}

/**
 * King and rook move together. `from`/`to` are the king's squares (White
 * kingside: e1 to g1); the rook's squares follow from `color` and `side`
 * (h1 to f1, a1 to d1, h8 to f8, a8 to d8).
 */
export interface CastlingMove {
	readonly kind: "castling";
	readonly from: Square;
	readonly to: Square;
	readonly color: Color;
	readonly side: CastlingSide;
}

/**
 * A pawn reaching the last rank and becoming `promoteTo`. Each promotion
 * square yields four moves, one per `PromotionType` (decision 4). A promotion
 * that captures sets `captured`.
 */
export interface PromotionMove {
	readonly kind: "promotion";
	readonly from: Square;
	readonly to: Square;
	readonly piece: Piece;
	readonly promoteTo: PromotionType;
	readonly captured: Piece | null;
}
