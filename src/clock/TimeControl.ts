/**
 * How much time each side gets: "5+3" is 300 and 3. Both numbers are finite,
 * `initialSeconds` is above 0 and `incrementSeconds` at least 0.
 */
export interface TimeControl {
	/** What each side starts with. */
	readonly initialSeconds: number;
	/** What a player gets after each own move. */
	readonly incrementSeconds: number;
}
