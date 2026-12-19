/**
 * Time left as text, rounded up, so only 0 shows as no time left:
 * - from 20 seconds up minutes and seconds: "15:00", "4:20", "0:20";
 * - below also tenths: "0:09.3", "0:00.0".
 */
export function clockText(milliseconds: number): string {
	if (milliseconds < TENTHS_BELOW_MS) {
		const tenths = Math.ceil(milliseconds / 100);
		return `${minutesAndSeconds(Math.floor(tenths / 10))}.${tenths % 10}`;
	}
	return minutesAndSeconds(Math.ceil(milliseconds / 1000));
}

const TENTHS_BELOW_MS = 20_000;

function minutesAndSeconds(seconds: number): string {
	const rest = String(seconds % 60).padStart(2, "0");
	return `${Math.floor(seconds / 60)}:${rest}`;
}
