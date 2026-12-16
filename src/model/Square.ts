const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
const RANKS = ["1", "2", "3", "4", "5", "6", "7", "8"] as const;

export type FileName = (typeof FILES)[number];
export type RankName = (typeof RANKS)[number];
/** `"a1"` ... `"h8"`: a typo like `"z9"` does not compile. */
export type SquareName = `${FileName}${RankName}`;

function isIndex(value: number): boolean {
	return Number.isInteger(value) && value >= 0 && value <= 7;
}

/**
 * One of the 64 squares of the board.
 *
 * - Coordinates: `file` 0-7 is a-h, `rank` 0-7 is ranks 1-8. Rank index 0 is
 *   White's side.
 * - Immutable and interned: exactly 64 instances exist, so two references to
 *   the same square are always `===` (Flyweight). Nothing outside this class
 *   can create a square.
 * - Knows nothing about colours or directions of play: "forward" for a pawn is
 *   the pawn's move generator's business, not the square's.
 */
export class Square {
	readonly file: number;
	readonly rank: number;
	readonly name: SquareName;

	private constructor(file: number, rank: number, name: SquareName) {
		this.file = file;
		this.rank = rank;
		this.name = name;
	}

	/** All 64 squares, a1, b1, ..., h1, a2, ..., h8. */
	static readonly all: readonly Square[] = Array.from(
		{ length: 64 },
		(_, i) => {
			const file = i % 8;
			const rank = Math.floor(i / 8);
			return new Square(file, rank, `${FILES[file]}${RANKS[rank]}`);
		},
	);

	private static readonly byName: ReadonlyMap<string, Square> = new Map(
		Square.all.map((square) => [square.name, square]),
	);

	/**
	 * The square at the given indices.
	 * @throws if an index is outside 0-7 (a programmer error).
	 */
	static at(file: number, rank: number): Square {
		if (!isIndex(file) || !isIndex(rank)) {
			throw new RangeError(`No square at file ${file}, rank ${rank}`);
		}
		return Square.all[rank * 8 + file];
	}

	/** The square with this name. Typed names cannot be invalid. */
	static from(name: SquareName): Square {
		return Square.byName.get(name) as Square;
	}

	/**
	 * The square named by untrusted text, or `null` if the text is not a
	 * square name. For parsers; never throws.
	 */
	static parse(text: string): Square | null {
		return Square.byName.get(text) ?? null;
	}

	/** The square `fileDelta` files and `rankDelta` ranks away, or `null` off the board. */
	offset(fileDelta: number, rankDelta: number): Square | null {
		const file = this.file + fileDelta;
		const rank = this.rank + rankDelta;
		return isIndex(file) && isIndex(rank) ? Square.at(file, rank) : null;
	}

	toString(): string {
		return this.name;
	}
}
