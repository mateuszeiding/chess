import type { PieceType } from "../../model/Piece";
import { CastlingMoves } from "./CastlingMoves";
import { CombinedMoves } from "./CombinedMoves";
import { ALL_DIRECTIONS, DIAGONAL, KNIGHT_JUMPS, STRAIGHT } from "./directions";
import type { MoveGenerator } from "./MoveGenerator";
import { PawnMoves } from "./PawnMoves";
import { SlideMoves } from "./SlideMoves";
import { StepMoves } from "./StepMoves";

/**
 * How each piece type moves: the registry from the model spec, decision 2.
 * A plain constant, not injected: no variants are in scope (YAGNI), and the
 * `MoveGenerator` interface keeps that door open.
 */
export const GENERATORS: Readonly<Record<PieceType, MoveGenerator>> = {
	pawn: new PawnMoves(),
	knight: new StepMoves(KNIGHT_JUMPS),
	bishop: new SlideMoves(DIAGONAL),
	rook: new SlideMoves(STRAIGHT),
	queen: new SlideMoves(ALL_DIRECTIONS),
	king: new CombinedMoves([new StepMoves(ALL_DIRECTIONS), new CastlingMoves()]),
};
