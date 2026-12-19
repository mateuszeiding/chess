import { describe, expect, it } from "vitest";
import { Square } from "../../model/Square";
import { position } from "../../testing/position";
import { CastlingMoves } from "./CastlingMoves";

const sq = Square.from;
const castling = new CastlingMoves();
const BOTH_SIDES = "r3k2r/8/8/8/8/8/8/R3K2R";

/** `[side, from, to]` of every castling the king on `king` can make. */
function castlings(fen: string, king: "e1" | "e8") {
	return castling
		.generate(position(fen), sq(king))
		.map((m) => [
			m.kind === "castling" ? m.side : m.kind,
			m.from.name,
			m.to.name,
		])
		.sort();
}

describe("CastlingMoves", () => {
	it("castles both ways for White", () => {
		expect(castlings(`${BOTH_SIDES} w KQkq - 0 1`, "e1")).toEqual([
			["kingside", "e1", "g1"],
			["queenside", "e1", "c1"],
		]);
	});

	it("castles both ways for Black", () => {
		expect(castlings(`${BOTH_SIDES} b KQkq - 0 1`, "e8")).toEqual([
			["kingside", "e8", "g8"],
			["queenside", "e8", "c8"],
		]);
	});

	it("needs the castling right", () => {
		expect(castlings(`${BOTH_SIDES} w Qkq - 0 1`, "e1")).toEqual([
			["queenside", "e1", "c1"],
		]);
	});

	it.each([
		["f1", "r3k2r/8/8/8/8/8/8/R3KB1R w KQkq - 0 1", "queenside"],
		["b1", "r3k2r/8/8/8/8/8/8/RN2K2R w KQkq - 0 1", "kingside"],
	])("is blocked by a piece on %s", (_, fen, remaining) => {
		expect(castlings(fen, "e1").map(([side]) => side)).toEqual([remaining]);
	});

	it.each([
		["e5", []],
		["f5", ["queenside"]],
		["g5", ["queenside"]],
		["d5", ["kingside"]],
		["c5", ["kingside"]],
		["b5", ["kingside", "queenside"]],
	])("with a black rook on %s allows %j", (rookSquare, allowed) => {
		const file = rookSquare.charCodeAt(0) - "a".charCodeAt(0);
		const rank5 = `${file > 0 ? file : ""}r${7 - file > 0 ? 7 - file : ""}`;
		const fen = `4k3/8/8/${rank5}/8/8/8/R3K2R w KQ - 0 1`;

		expect(castlings(fen, "e1").map(([side]) => side)).toEqual(allowed);
	});

	it("gives nothing for a piece that is not the king on its start square", () => {
		expect(
			castling.generate(position(`${BOTH_SIDES} w KQkq - 0 1`), sq("a1")),
		).toEqual([]);
	});
});
