import type { Board } from "../model/Board";
import { CastlingRights, type CastlingSide } from "../model/CastlingRights";
import { type Color, opposite, Piece } from "../model/Piece";
import { Position } from "../model/Position";
import { Square } from "../model/Square";
import { GENERATORS } from "./generators/registry";
import type { Move } from "./Move";

export { isAttacked } from "./attacks";

/**
 * Every pseudo-legal move of the side to move: the `GENERATORS` entry of
 * each of its pieces, on its square. Moves that leave the mover's own king
 * in check are included; the rules layer filters them.
 *
 * Precondition: the side not to move is not in check. Such a position cannot
 * arise in a game, the model does not rule it out (the rules layer owns that
 * invariant and rejects such positions), and in it this function would offer
 * a capture of the king.
 */
export function generateMoves(position: Position): readonly Move[] {
	const moves: Move[] = [];
	for (const [square, piece] of position.board.pieces()) {
		if (piece.color === position.sideToMove) {
			moves.push(...GENERATORS[piece.type].generate(position, square));
		}
	}
	return moves;
}

/**
 * The position after `move`. Trusts its input: `move` must come from
 * generating moves for this `position` (a foreign move is a programmer error
 * and may make `Position.create` throw). Same precondition as
 * `generateMoves`: capturing a king breaks model invariant 1 and throws.
 *
 * Besides moving pieces it updates (movement spec, decision 5):
 * - `sideToMove`: the other side.
 * - `fullmoveNumber`: +1 after Black's move.
 * - `halfmoveClock`: 0 after a pawn move or any capture, otherwise +1.
 * - `castlingRights`: a king move removes both rights of its colour; a move
 *   from a1/h1/a8/h8 removes that corner's right; a move onto one of those
 *   corners removes that corner's right too (its rook was captured).
 * - `enPassantSquare`: after a `double-step`, the skipped square, but only if
 *   an opposing pawn stands beside the landing square; otherwise `null`.
 */
export function applyMove(position: Position, move: Move): Position {
	const mover = position.sideToMove;
	const resetsClock =
		move.kind !== "castling" &&
		(move.piece.type === "pawn" ||
			move.kind === "capture" ||
			(move.kind === "promotion" && move.captured !== null));

	return Position.create({
		board: movePieces(position.board, move),
		sideToMove: opposite(mover),
		castlingRights: updateCastlingRights(position.castlingRights, move),
		enPassantSquare: enPassantAfter(position, move),
		halfmoveClock: resetsClock ? 0 : position.halfmoveClock + 1,
		fullmoveNumber: position.fullmoveNumber + (mover === "black" ? 1 : 0),
	});
}

/** The rook's start and target files for each castling side. */
const CASTLING_ROOK_FILES: Record<
	CastlingSide,
	{ readonly from: number; readonly to: number }
> = {
	kingside: { from: 7, to: 5 },
	queenside: { from: 0, to: 3 },
};

function movePieces(board: Board, move: Move): Board {
	switch (move.kind) {
		case "quiet":
		case "capture":
		case "double-step":
			return board.without(move.from).with(move.to, move.piece);
		case "en-passant":
			return board
				.without(move.from)
				.without(move.capturedOn)
				.with(move.to, move.piece);
		case "castling": {
			const rank = move.from.rank;
			const rook = CASTLING_ROOK_FILES[move.side];
			return board
				.without(move.from)
				.without(Square.at(rook.from, rank))
				.with(move.to, Piece.of(move.color, "king"))
				.with(Square.at(rook.to, rank), Piece.of(move.color, "rook"));
		}
		case "promotion":
			return board
				.without(move.from)
				.with(move.to, Piece.of(move.piece.color, move.promoteTo));
		default: {
			const unhandled: never = move;
			throw new Error(`Unhandled move: ${JSON.stringify(unhandled)}`);
		}
	}
}

function updateCastlingRights(
	rights: CastlingRights,
	move: Move,
): CastlingRights {
	/** Whether this move ends `color`'s right on `side`. */
	const ends = (color: Color, side: CastlingSide): boolean => {
		const rank = color === "white" ? 0 : 7;
		const kingSquare = Square.at(4, rank);
		const rookSquare = Square.at(CASTLING_ROOK_FILES[side].from, rank);
		return (
			move.from === kingSquare ||
			move.from === rookSquare ||
			move.to === rookSquare
		);
	};
	const keeps = (color: Color, side: CastlingSide) =>
		rights.has(color, side) && !ends(color, side);

	return CastlingRights.of({
		whiteKingside: keeps("white", "kingside"),
		whiteQueenside: keeps("white", "queenside"),
		blackKingside: keeps("black", "kingside"),
		blackQueenside: keeps("black", "queenside"),
	});
}

/** The skipped square after a double step, if an opposing pawn could capture there. */
function enPassantAfter(position: Position, move: Move): Square | null {
	if (move.kind !== "double-step") {
		return null;
	}
	const enemyPawn = Piece.of(opposite(position.sideToMove), "pawn");
	const canCapture = [-1, 1].some((side) => {
		const beside = move.to.offset(side, 0);
		return beside !== null && position.board.get(beside) === enemyPawn;
	});
	return canCapture
		? Square.at(move.from.file, (move.from.rank + move.to.rank) / 2)
		: null;
}
