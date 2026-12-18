import type { PieceType } from "../../model/Piece";

/** Asks for the plain text form; without it some systems draw an emoji. */
const TEXT_STYLE = "\uFE0E";

const SYMBOLS: Record<PieceType, string> = {
	king: "♚",
	queen: "♛",
	rook: "♜",
	bishop: "♝",
	knight: "♞",
	pawn: "♟",
};

/** The filled symbol of a piece; its colour comes from CSS. */
export function pieceSymbol(type: PieceType): string {
	return SYMBOLS[type] + TEXT_STYLE;
}
