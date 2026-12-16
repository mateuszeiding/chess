import { err, ok, type Result } from "../shared/Result";
import { Board } from "./Board";
import { CastlingRights } from "./CastlingRights";
import { type Color, Piece, type PieceType } from "./Piece";
import {
	Position,
	type PositionFields,
	type PositionViolation,
	validatePosition,
} from "./Position";
import { Square } from "./Square";

/**
 * Converts between `Position` and FEN text. Lives at the edge of the model:
 * `Fen` knows `Position`, `Position` does not know `Fen` (model spec,
 * decision 5). Use as `import * as Fen from "./Fen"`.
 */

export const INITIAL =
	"rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

/**
 * Why a text is not a valid FEN. Each case has a stable `code`, so the UI can
 * tell a malformed text from a well-formed one describing an impossible
 * position.
 */
export type FenError =
	| { readonly code: "wrong-field-count"; readonly found: number }
	| { readonly code: "wrong-rank-count"; readonly found: number }
	/** `rank` is 1-8; `width` is how many squares the rank described. */
	| {
			readonly code: "wrong-rank-width";
			readonly rank: number;
			readonly width: number;
	  }
	| { readonly code: "unknown-piece"; readonly char: string }
	| { readonly code: "invalid-side-to-move"; readonly found: string }
	| { readonly code: "invalid-castling"; readonly found: string }
	| { readonly code: "invalid-en-passant"; readonly found: string }
	| { readonly code: "invalid-halfmove-clock"; readonly found: string }
	| { readonly code: "invalid-fullmove-number"; readonly found: string }
	| {
			readonly code: "invalid-position";
			readonly violations: readonly PositionViolation[];
	  };

/**
 * Parses untrusted text. Never throws.
 *
 * Strict: all six fields are required, separated by single spaces; leading and
 * trailing whitespace is ignored; letters are case-sensitive as in the FEN
 * standard. A well-formed text that breaks a position invariant gives
 * `invalid-position` with every violation.
 */
export function parse(text: string): Result<Position, FenError> {
	const fields = text.trim().split(" ");
	if (fields.length !== 6) {
		return err({ code: "wrong-field-count", found: fields.length });
	}
	const [placement, side, castling, enPassant, halfmove, fullmove] = fields;

	const board = parsePlacement(placement);
	if (!board.ok) {
		return board;
	}
	if (side !== "w" && side !== "b") {
		return err({ code: "invalid-side-to-move", found: side });
	}
	const castlingRights = parseCastling(castling);
	if (castlingRights === null) {
		return err({ code: "invalid-castling", found: castling });
	}
	const enPassantSquare = enPassant === "-" ? null : Square.parse(enPassant);
	if (
		enPassant !== "-" &&
		(enPassantSquare === null ||
			(enPassantSquare.rank !== 2 && enPassantSquare.rank !== 5))
	) {
		return err({ code: "invalid-en-passant", found: enPassant });
	}
	if (!DIGITS.test(halfmove)) {
		return err({ code: "invalid-halfmove-clock", found: halfmove });
	}
	if (!DIGITS.test(fullmove)) {
		return err({ code: "invalid-fullmove-number", found: fullmove });
	}

	const position: PositionFields = {
		board: board.value,
		sideToMove: side === "w" ? "white" : "black",
		castlingRights,
		enPassantSquare,
		halfmoveClock: Number(halfmove),
		fullmoveNumber: Number(fullmove),
	};
	const violations = validatePosition(position);
	if (violations.length > 0) {
		return err({ code: "invalid-position", violations });
	}
	return ok(Position.create(position));
}

const DIGITS = /^\d+$/;

const PIECE_LETTERS: Record<PieceType, string> = {
	pawn: "p",
	knight: "n",
	bishop: "b",
	rook: "r",
	queen: "q",
	king: "k",
};

const PIECES_BY_LETTER: ReadonlyMap<string, Piece> = new Map(
	(Object.entries(PIECE_LETTERS) as [PieceType, string][]).flatMap(
		([type, letter]) => [
			[letter.toUpperCase(), Piece.of("white", type)],
			[letter, Piece.of("black", type)],
		],
	),
);

/** Castling letters in FEN order, with the right each one grants. */
const CASTLING_LETTERS = [
	["K", "whiteKingside"],
	["Q", "whiteQueenside"],
	["k", "blackKingside"],
	["q", "blackQueenside"],
] as const;

function parsePlacement(placement: string): Result<Board, FenError> {
	const ranks = placement.split("/");
	if (ranks.length !== 8) {
		return err({ code: "wrong-rank-count", found: ranks.length });
	}
	let board = Board.empty();
	for (const [index, text] of ranks.entries()) {
		const rank = 7 - index; // FEN lists rank 8 first.
		let file = 0;
		for (const char of text) {
			if (char >= "1" && char <= "8") {
				file += Number(char);
				continue;
			}
			const piece = PIECES_BY_LETTER.get(char);
			if (piece === undefined) {
				return err({ code: "unknown-piece", char });
			}
			if (file < 8) {
				board = board.with(Square.at(file, rank), piece);
			}
			file += 1;
		}
		if (file !== 8) {
			return err({ code: "wrong-rank-width", rank: rank + 1, width: file });
		}
	}
	return ok(board);
}

/** The rights `text` grants, or `null` if it is not `-` or an ordered subset of `KQkq`. */
function parseCastling(text: string): CastlingRights | null {
	if (text === "-") {
		return CastlingRights.NONE;
	}
	const flags = {
		whiteKingside: false,
		whiteQueenside: false,
		blackKingside: false,
		blackQueenside: false,
	};
	let rest = text;
	for (const [letter, flag] of CASTLING_LETTERS) {
		if (rest.startsWith(letter)) {
			flags[flag] = true;
			rest = rest.slice(1);
		}
	}
	return rest === "" && text !== "" ? CastlingRights.of(flags) : null;
}

/** The FEN of `position`. `parse(stringify(p))` gives back an equal position. */
export function stringify(position: Position): string {
	return [
		stringifyPlacement(position.board),
		position.sideToMove === "white" ? "w" : "b",
		stringifyCastling(position.castlingRights),
		position.enPassantSquare?.name ?? "-",
		String(position.halfmoveClock),
		String(position.fullmoveNumber),
	].join(" ");
}

function letterOf(piece: Piece): string {
	const letter = PIECE_LETTERS[piece.type];
	return piece.color === "white" ? letter.toUpperCase() : letter;
}

function stringifyPlacement(board: Board): string {
	const ranks: string[] = [];
	for (let rank = 7; rank >= 0; rank--) {
		let text = "";
		let empty = 0;
		for (let file = 0; file < 8; file++) {
			const piece = board.get(Square.at(file, rank));
			if (piece === null) {
				empty += 1;
				continue;
			}
			text += (empty > 0 ? String(empty) : "") + letterOf(piece);
			empty = 0;
		}
		ranks.push(text + (empty > 0 ? String(empty) : ""));
	}
	return ranks.join("/");
}

function stringifyCastling(rights: CastlingRights): string {
	const text = CASTLING_LETTERS.filter(([letter]) => {
		const color: Color = letter === letter.toUpperCase() ? "white" : "black";
		const side = letter.toLowerCase() === "k" ? "kingside" : "queenside";
		return rights.has(color, side);
	})
		.map(([letter]) => letter)
		.join("");
	return text === "" ? "-" : text;
}
