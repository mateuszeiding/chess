import { Board } from "./Board";
import { CastlingRights, type CastlingSide } from "./CastlingRights";
import { COLORS, type Color, opposite, Piece, type PieceType } from "./Piece";
import { Square } from "./Square";

/** Everything that describes a position: exactly the six fields of FEN. */
export interface PositionFields {
	readonly board: Board;
	readonly sideToMove: Color;
	readonly castlingRights: CastlingRights;
	/** The square a pawn skipped with a double step on the last move, if any. */
	readonly enPassantSquare: Square | null;
	/** Half-moves since the last capture or pawn move (fifty-move rule). */
	readonly halfmoveClock: number;
	/** Starts at 1 and grows after each Black move. */
	readonly fullmoveNumber: number;
}

/** One broken invariant of a position. Each has a stable `code`. */
export type PositionViolation =
	| {
			readonly code: "king-count";
			readonly color: Color;
			readonly count: number;
	  }
	| { readonly code: "pawn-on-back-rank"; readonly square: Square }
	| { readonly code: "invalid-en-passant-square"; readonly square: Square }
	| {
			readonly code: "castling-without-pieces";
			readonly color: Color;
			readonly side: CastlingSide;
	  }
	| { readonly code: "invalid-halfmove-clock"; readonly value: number }
	| { readonly code: "invalid-fullmove-number"; readonly value: number };

/**
 * Every invariant `fields` break, or an empty array if there are none.
 * The single place the invariants are checked: `Position.create` throws on
 * the result, `Fen.parse` turns it into a `FenError`.
 */
export function validatePosition(
	fields: PositionFields,
): readonly PositionViolation[] {
	return [
		...kingCountViolations(fields),
		...backRankPawnViolations(fields),
		...enPassantViolations(fields),
		...castlingViolations(fields),
		...counterViolations(fields),
	];
}

function kingCountViolations({ board }: PositionFields): PositionViolation[] {
	const pieces = [...board.pieces()];
	return COLORS.flatMap((color) => {
		const count = pieces.filter(
			([, piece]) => piece === Piece.of(color, "king"),
		).length;
		return count === 1 ? [] : [{ code: "king-count", color, count } as const];
	});
}

function backRankPawnViolations({
	board,
}: PositionFields): PositionViolation[] {
	return [...board.pieces()]
		.filter(
			([square, piece]) =>
				piece.type === "pawn" && (square.rank === 0 || square.rank === 7),
		)
		.map(([square]) => ({ code: "pawn-on-back-rank", square }) as const);
}

function enPassantViolations({
	board,
	sideToMove,
	enPassantSquare: square,
}: PositionFields): PositionViolation[] {
	if (square === null) {
		return [];
	}
	// The side that just moved went from `start` over `square` to `landing`.
	const mover = opposite(sideToMove);
	const step = mover === "white" ? 1 : -1;
	const expectedRank = mover === "white" ? 2 : 5;
	const start = square.offset(0, -step);
	const landing = square.offset(0, step);
	const valid =
		square.rank === expectedRank &&
		start !== null &&
		landing !== null &&
		board.get(square) === null &&
		board.get(start) === null &&
		board.get(landing) === Piece.of(mover, "pawn");
	return valid ? [] : [{ code: "invalid-en-passant-square", square }];
}

const CASTLING_ROOK_FILE: Record<CastlingSide, number> = {
	kingside: 7,
	queenside: 0,
};

function castlingViolations({
	board,
	castlingRights,
}: PositionFields): PositionViolation[] {
	return COLORS.flatMap((color) => {
		const rank = color === "white" ? 0 : 7;
		return (["kingside", "queenside"] as const)
			.filter((side) => castlingRights.has(color, side))
			.filter(
				(side) =>
					board.get(Square.at(4, rank)) !== Piece.of(color, "king") ||
					board.get(Square.at(CASTLING_ROOK_FILE[side], rank)) !==
						Piece.of(color, "rook"),
			)
			.map(
				(side) => ({ code: "castling-without-pieces", color, side }) as const,
			);
	});
}

function counterViolations({
	halfmoveClock,
	fullmoveNumber,
}: PositionFields): PositionViolation[] {
	const violations: PositionViolation[] = [];
	if (!Number.isSafeInteger(halfmoveClock) || halfmoveClock < 0) {
		violations.push({ code: "invalid-halfmove-clock", value: halfmoveClock });
	}
	if (!Number.isSafeInteger(fullmoveNumber) || fullmoveNumber < 1) {
		violations.push({ code: "invalid-fullmove-number", value: fullmoveNumber });
	}
	return violations;
}

const BACK_RANK: readonly PieceType[] = [
	"rook",
	"knight",
	"bishop",
	"queen",
	"king",
	"bishop",
	"knight",
	"rook",
];

/** Thrown when code (not the user) builds a position that breaks an invariant. */
export class InvalidPositionError extends Error {
	readonly violations: readonly PositionViolation[];

	constructor(violations: readonly PositionViolation[]) {
		super(`Invalid position: ${violations.map((v) => v.code).join(", ")}`);
		this.violations = violations;
	}
}

/**
 * A complete chess position: the board plus whose move it is, castling rights,
 * en passant square and move counters.
 *
 * Immutable: making a move will return a new position (subsystem 2).
 *
 * Invariants - every `Position` that exists guarantees:
 * 1. Each side has exactly one king.
 * 2. No pawn stands on rank 1 or rank 8.
 * 3. If `enPassantSquare` is set, a double step could have just left it: it is
 *    on rank 6 when White is to move (rank 3 when Black is), it and the
 *    pawn's start square are empty, and a pawn of the side that just moved
 *    stands where it landed (for e6: e7 and e6 empty, a black pawn on e5).
 * 4. Each castling right implies the king and that rook on their start
 *    squares (White: e1, a1/h1; Black: e8, a8/h8).
 * 5. `halfmoveClock` is a safe integer >= 0, `fullmoveNumber` a safe integer
 *    >= 1 (`Number.isSafeInteger`), so FEN round trips stay exact.
 *
 * Not guaranteed here (the model cannot see attacks): that the side not to
 * move is not in check - the rules layer owns that. Not guaranteed by anyone:
 * that the position is reachable from the start.
 */
export class Position implements PositionFields {
	readonly board: Board;
	readonly sideToMove: Color;
	readonly castlingRights: CastlingRights;
	readonly enPassantSquare: Square | null;
	readonly halfmoveClock: number;
	readonly fullmoveNumber: number;

	private constructor(fields: PositionFields) {
		this.board = fields.board;
		this.sideToMove = fields.sideToMove;
		this.castlingRights = fields.castlingRights;
		this.enPassantSquare = fields.enPassantSquare;
		this.halfmoveClock = fields.halfmoveClock;
		this.fullmoveNumber = fields.fullmoveNumber;
	}

	/**
	 * The only way to build a position.
	 * @throws InvalidPositionError if `fields` break any invariant.
	 */
	static create(fields: PositionFields): Position {
		const violations = validatePosition(fields);
		if (violations.length > 0) {
			throw new InvalidPositionError(violations);
		}
		return new Position(fields);
	}

	/** The standard starting position, built in code (not from FEN). */
	static initial(): Position {
		let board = Board.empty();
		for (const [file, type] of BACK_RANK.entries()) {
			board = board
				.with(Square.at(file, 0), Piece.of("white", type))
				.with(Square.at(file, 1), Piece.of("white", "pawn"))
				.with(Square.at(file, 6), Piece.of("black", "pawn"))
				.with(Square.at(file, 7), Piece.of("black", type));
		}
		return Position.create({
			board,
			sideToMove: "white",
			castlingRights: CastlingRights.ALL,
			enPassantSquare: null,
			halfmoveClock: 0,
			fullmoveNumber: 1,
		});
	}

	/** The square of `color`'s king. Always exists (invariant 1). */
	kingOf(color: Color): Square {
		const king = Piece.of(color, "king");
		for (const [square, piece] of this.board.pieces()) {
			if (piece === king) {
				return square;
			}
		}
		throw new Error(`Invariant broken: no ${color} king`);
	}
}
