import type { TimeControl } from "../clock/TimeControl";
import type { Answer } from "./Dialog";

/**
 * What was chosen for a new game; `time` is `null` for a game without a
 * clock. Wrapped, because a bare `null` from `Dialog.ask` means "cancelled".
 */
export interface NewGameChoice {
	readonly time: TimeControl | null;
}

/**
 * The times to choose from in a new game (clock spec, decision 5). "3+2" is
 * 3 minutes and 2 seconds per move.
 */
export const TIME_ANSWERS: readonly Answer<NewGameChoice>[] = [
	{ label: "No clock", value: { time: null } },
	{ label: "3+2", value: { time: timeControl(3, 2) } },
	{ label: "5+0", value: { time: timeControl(5, 0) } },
	{ label: "10+0", value: { time: timeControl(10, 0) } },
	{ label: "15+10", value: { time: timeControl(15, 10) } },
];

function timeControl(minutes: number, incrementSeconds: number): TimeControl {
	return { initialSeconds: minutes * 60, incrementSeconds };
}
