import { describe, expect, it } from "vitest";
import { clockText } from "./clockText";

describe("clockText", () => {
	it.each([
		[900_000, "15:00"],
		[260_000, "4:20"],
		[259_001, "4:20"],
		[20_000, "0:20"],
		[19_950, "0:20.0"],
		[19_900, "0:19.9"],
		[9_300, "0:09.3"],
		[9_201, "0:09.3"],
		[0.5, "0:00.1"],
		[0, "0:00.0"],
	])("%d ms is %s", (milliseconds, text) => {
		expect(clockText(milliseconds)).toBe(text);
	});
});
