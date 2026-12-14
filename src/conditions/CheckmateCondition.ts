import type { IMove } from "../moves/IMove";
import { PIECE_VARIANT } from "../pieces/enums";
import { Position } from "../structures/Position";
import type { ICondition } from "./ICondition";

export class CheckmateCondition implements ICondition {
	check(move: IMove): boolean {
		if (move.board.currentPlayer.color !== move.piece.color) {
			return true;
		}

		const boardCopy = move.board.clone();
		const enemyPieces = boardCopy.waitingPlayer.pieces;
		const pieceCopy = boardCopy.chessboard.at(move.piece.position);
		const targetCopy = boardCopy.chessboard.at(move.target.position);

		const king = boardCopy.currentPlayer.pieces.find(
			(piece) => piece.variant === PIECE_VARIANT.King,
		);

		if (!king) {
			throw new Error("Current player has no king");
		}

		boardCopy.chessboard.set(pieceCopy.position, targetCopy);
		boardCopy.chessboard.set(targetCopy.position, pieceCopy);

		const piecePos = new Position(pieceCopy.position.x, pieceCopy.position.y);
		pieceCopy.position.set(targetCopy.position);
		targetCopy.position.set(piecePos);

		for (const piece of enemyPieces) {
			const possibleMoves = piece.getPossibleMoves(boardCopy);

			if (possibleMoves.some((possibleMove) => possibleMove.target === king)) {
				move.board.painter.addInvalidMove(move);
				return false;
			}
		}

		return true;
	}
}
