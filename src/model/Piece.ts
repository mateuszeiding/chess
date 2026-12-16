export const COLORS = ["white", "black"] as const;
export type Color = (typeof COLORS)[number];

export function opposite(color: Color): Color {
	return color === "white" ? "black" : "white";
}

export const PIECE_TYPES = [
	"pawn",
	"knight",
	"bishop",
	"rook",
	"queen",
	"king",
] as const;
export type PieceType = (typeof PIECE_TYPES)[number];

/**
 * A chess piece as plain data: its colour and type. Nothing else.
 *
 * - A piece does not know its square; placement lives only in `Board`.
 * - A piece does not know how it moves; that lives in the moves layer, in a
 *   registry keyed by `PieceType` (model spec, decision 2).
 * - Immutable and interned: there are exactly 12 instances, so
 *   `Piece.of(c, t) === Piece.of(c, t)` always holds (Flyweight).
 */
export class Piece {
	readonly color: Color;
	readonly type: PieceType;

	private constructor(color: Color, type: PieceType) {
		this.color = color;
		this.type = type;
	}

	private static readonly instances: ReadonlyMap<string, Piece> = new Map(
		COLORS.flatMap((color) =>
			PIECE_TYPES.map((type) => [`${color}:${type}`, new Piece(color, type)]),
		),
	);

	/** The shared instance for this colour and type. */
	static of(color: Color, type: PieceType): Piece {
		return Piece.instances.get(`${color}:${type}`) as Piece;
	}
}
