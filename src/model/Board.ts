import type { Piece } from "./Piece";
import type { Square } from "./Square";

/**
 * Placement of pieces on squares, and nothing more: no side to move, no
 * castling rights, no rules. A board may hold any placement, even one that
 * makes no chess sense; `Position` is what guarantees a sensible one.
 *
 * Immutable: `with` and `without` return a new board and leave this one as it
 * was. How pieces are stored is private and may change freely.
 */
export class Board {
	private readonly squares: ReadonlyMap<Square, Piece>;

	private constructor(squares: ReadonlyMap<Square, Piece>) {
		this.squares = squares;
	}

	static empty(): Board {
		return new Board(new Map());
	}

	/** The piece on the square, or `null` if the square is empty. */
	get(square: Square): Piece | null {
		return this.squares.get(square) ?? null;
	}

	/** A new board with `piece` on `square`, replacing whatever stood there. */
	with(square: Square, piece: Piece): Board {
		const squares = new Map(this.squares);
		squares.set(square, piece);
		return new Board(squares);
	}

	/** A new board with `square` empty. */
	without(square: Square): Board {
		const squares = new Map(this.squares);
		squares.delete(square);
		return new Board(squares);
	}

	/** Every occupied square with its piece, in no guaranteed order. */
	pieces(): Iterable<readonly [Square, Piece]> {
		return this.squares.entries();
	}
}
