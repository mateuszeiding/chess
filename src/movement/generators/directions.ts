/** A step on the board: `[fileDelta, rankDelta]`. Positive rank is towards rank 8. */
export type Offset = readonly [fileDelta: number, rankDelta: number];

export const STRAIGHT: readonly Offset[] = [
	[0, 1],
	[0, -1],
	[1, 0],
	[-1, 0],
];

export const DIAGONAL: readonly Offset[] = [
	[1, 1],
	[1, -1],
	[-1, 1],
	[-1, -1],
];

export const ALL_DIRECTIONS: readonly Offset[] = [...STRAIGHT, ...DIAGONAL];

export const KNIGHT_JUMPS: readonly Offset[] = [
	[1, 2],
	[2, 1],
	[2, -1],
	[1, -2],
	[-1, -2],
	[-2, -1],
	[-2, 1],
	[-1, 2],
];
