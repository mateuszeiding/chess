import type { Color } from "./Piece";

export type CastlingSide = "kingside" | "queenside";

export interface CastlingFlags {
	readonly whiteKingside: boolean;
	readonly whiteQueenside: boolean;
	readonly blackKingside: boolean;
	readonly blackQueenside: boolean;
}

/**
 * Which castlings are still allowed in principle: neither the king nor that
 * rook has moved (or been captured). Whether castling is possible right now
 * (empty squares, no check) is the rules layer's business.
 *
 * Four flags, exactly as FEN writes them (`KQkq`). Immutable.
 */
export class CastlingRights {
	private readonly flags: CastlingFlags;

	private constructor(flags: CastlingFlags) {
		this.flags = flags;
	}

	static readonly ALL: CastlingRights = new CastlingRights({
		whiteKingside: true,
		whiteQueenside: true,
		blackKingside: true,
		blackQueenside: true,
	});

	static readonly NONE: CastlingRights = new CastlingRights({
		whiteKingside: false,
		whiteQueenside: false,
		blackKingside: false,
		blackQueenside: false,
	});

	static of(flags: CastlingFlags): CastlingRights {
		return new CastlingRights({ ...flags });
	}

	has(color: Color, side: CastlingSide): boolean {
		const key =
			`${color}${side === "kingside" ? "Kingside" : "Queenside"}` as const;
		return this.flags[key];
	}
}
