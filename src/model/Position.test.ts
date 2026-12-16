import { describe, expect, it } from "vitest";
import { Board } from "./Board";
import { CastlingRights } from "./CastlingRights";
import { type Color, Piece } from "./Piece";
import {
	InvalidPositionError,
	Position,
	type PositionFields,
	validatePosition,
} from "./Position";
import { Square, type SquareName } from "./Square";

const wK = Piece.of("white", "king");
const bK = Piece.of("black", "king");
const wP = Piece.of("white", "pawn");
const bP = Piece.of("black", "pawn");
const wR = Piece.of("white", "rook");
const bR = Piece.of("black", "rook");
const wN = Piece.of("white", "knight");

const sq = Square.from;

interface Setup {
	pieces?: [SquareName, Piece][];
	withKings?: boolean;
	sideToMove?: Color;
	castlingRights?: CastlingRights;
	enPassant?: SquareName;
	halfmoveClock?: number;
	fullmoveNumber?: number;
}

/** Fields with sensible defaults; kings on e1 and e8 unless `withKings: false`. */
function fields(setup: Setup = {}): PositionFields {
	const placed: [SquareName, Piece][] = [
		...(setup.withKings === false
			? []
			: ([
					["e1", wK],
					["e8", bK],
				] as [SquareName, Piece][])),
		...(setup.pieces ?? []),
	];
	const board = placed.reduce(
		(b, [name, piece]) => b.with(sq(name), piece),
		Board.empty(),
	);
	return {
		board,
		sideToMove: setup.sideToMove ?? "white",
		castlingRights: setup.castlingRights ?? CastlingRights.NONE,
		enPassantSquare: setup.enPassant ? sq(setup.enPassant) : null,
		halfmoveClock: setup.halfmoveClock ?? 0,
		fullmoveNumber: setup.fullmoveNumber ?? 1,
	};
}

const codes = (setup: Setup) =>
	validatePosition(fields(setup)).map((v) => v.code);

describe("Position.initial", () => {
	it("is the standard starting position", () => {
		const p = Position.initial();

		expect([...p.board.pieces()]).toHaveLength(32);
		expect(p.board.get(sq("d1"))).toBe(Piece.of("white", "queen"));
		expect(p.board.get(sq("g8"))).toBe(Piece.of("black", "knight"));
		expect(p.board.get(sq("c7"))).toBe(bP);
		expect(p.sideToMove).toBe("white");
		expect(p.castlingRights).toBe(CastlingRights.ALL);
		expect(p.enPassantSquare).toBeNull();
		expect(p.halfmoveClock).toBe(0);
		expect(p.fullmoveNumber).toBe(1);
	});

	it("knows where the kings are", () => {
		const p = Position.initial();

		expect(p.kingOf("white")).toBe(sq("e1"));
		expect(p.kingOf("black")).toBe(sq("e8"));
	});
});

describe("validatePosition", () => {
	it("accepts two lone kings", () => {
		expect(validatePosition(fields())).toEqual([]);
	});

	it("requires exactly one king per side", () => {
		expect(
			validatePosition(fields({ withKings: false, pieces: [["e8", bK]] })),
		).toEqual([{ code: "king-count", color: "white", count: 0 }]);
		expect(validatePosition(fields({ pieces: [["a8", bK]] }))).toEqual([
			{ code: "king-count", color: "black", count: 2 },
		]);
	});

	it("rejects pawns on the back ranks", () => {
		const violations = validatePosition(
			fields({
				pieces: [
					["a8", wP],
					["h1", bP],
				],
			}),
		);

		expect(violations).toHaveLength(2);
		expect(violations).toContainEqual({
			code: "pawn-on-back-rank",
			square: sq("a8"),
		});
		expect(violations).toContainEqual({
			code: "pawn-on-back-rank",
			square: sq("h1"),
		});
	});

	describe("en passant square", () => {
		const afterE7E5: Setup = {
			sideToMove: "white",
			enPassant: "e6",
			pieces: [["e5", bP]],
		};

		it("accepts the square a black double step just left", () => {
			expect(codes(afterE7E5)).toEqual([]);
		});

		it("accepts the square a white double step just left", () => {
			expect(
				codes({ sideToMove: "black", enPassant: "e3", pieces: [["e4", wP]] }),
			).toEqual([]);
		});

		it.each<[string, Setup]>([
			[
				"on the wrong rank for the side to move",
				{ ...afterE7E5, enPassant: "e3" },
			],
			[
				"with the start square occupied",
				{
					...afterE7E5,
					pieces: [
						["e5", bP],
						["e7", wN],
					],
				},
			],
			[
				"with the square itself occupied",
				{
					...afterE7E5,
					pieces: [
						["e5", bP],
						["e6", wN],
					],
				},
			],
			["without the pawn that moved", { ...afterE7E5, pieces: [] }],
			[
				"with a pawn of the wrong colour",
				{ ...afterE7E5, pieces: [["e5", wP]] },
			],
		])("rejects it %s", (_, setup) => {
			expect(codes(setup)).toEqual(["invalid-en-passant-square"]);
		});
	});

	it("requires king and rook for every castling right", () => {
		expect(codes({ castlingRights: CastlingRights.ALL })).toEqual([
			"castling-without-pieces",
			"castling-without-pieces",
			"castling-without-pieces",
			"castling-without-pieces",
		]);
		expect(
			codes({
				castlingRights: CastlingRights.ALL,
				pieces: [
					["a1", wR],
					["h1", wR],
					["a8", bR],
					["h8", bR],
				],
			}),
		).toEqual([]);
	});

	it("names the missing castling right", () => {
		expect(
			validatePosition(
				fields({
					castlingRights: CastlingRights.of({
						whiteKingside: false,
						whiteQueenside: true,
						blackKingside: false,
						blackQueenside: false,
					}),
				}),
			),
		).toEqual([
			{ code: "castling-without-pieces", color: "white", side: "queenside" },
		]);
	});

	it("rejects impossible move counters", () => {
		expect(codes({ halfmoveClock: -1 })).toEqual(["invalid-halfmove-clock"]);
		expect(codes({ halfmoveClock: 0.5 })).toEqual(["invalid-halfmove-clock"]);
		expect(codes({ fullmoveNumber: 0 })).toEqual(["invalid-fullmove-number"]);
	});

	it("rejects counters beyond the safe integer range", () => {
		const unsafe = Number.MAX_SAFE_INTEGER + 1;

		expect(codes({ halfmoveClock: unsafe })).toEqual([
			"invalid-halfmove-clock",
		]);
		expect(codes({ fullmoveNumber: unsafe })).toEqual([
			"invalid-fullmove-number",
		]);
		expect(codes({ fullmoveNumber: Number.MAX_SAFE_INTEGER })).toEqual([]);
	});

	it("reports every broken invariant at once", () => {
		expect(
			codes({ withKings: false, pieces: [["a1", wP]], fullmoveNumber: 0 }),
		).toEqual([
			"king-count",
			"king-count",
			"pawn-on-back-rank",
			"invalid-fullmove-number",
		]);
	});
});

describe("Position.create", () => {
	it("returns a position for valid fields", () => {
		const p = Position.create(fields({ pieces: [["d4", wN]] }));

		expect(p.board.get(sq("d4"))).toBe(wN);
		expect(p.kingOf("black")).toBe(sq("e8"));
	});

	it("throws with every violation for invalid fields", () => {
		const invalid = fields({ withKings: false, halfmoveClock: -1 });

		expect(() => Position.create(invalid)).toThrow(InvalidPositionError);
		try {
			Position.create(invalid);
		} catch (error) {
			expect((error as InvalidPositionError).violations).toEqual(
				validatePosition(invalid),
			);
		}
	});
});
