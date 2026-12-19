import type { Clock } from "../../clock/Clock";
import type { Color } from "../../model/Piece";
import { clockText } from "../text/clockText";
import { colorName } from "../text/colorName";
import type { View } from "./View";

/**
 * The time left for both sides (`clockText`) with the names of the colours.
 * The running one stands out, not only by colour. Exists only in a game with
 * a clock.
 */
export class ClockView implements View {
	readonly element = document.createElement("div");

	private readonly clock: Clock;
	private readonly sides = [clockSide("white"), clockSide("black")];

	constructor(clock: Clock) {
		this.clock = clock;
		this.element.className = "clock";
		this.element.append(...this.sides.map((side) => side.element));
	}

	render(): void {
		for (const { color, element, time } of this.sides) {
			time.textContent = clockText(this.clock.remaining(color));
			element.classList.toggle("running", this.clock.running === color);
		}
	}
}

function clockSide(color: Color) {
	const element = document.createElement("p");
	const time = document.createElement("span");
	time.setAttribute("role", "timer");
	time.setAttribute("aria-label", `${colorName(color)}'s time`);
	element.append(`${colorName(color)} `, time);
	return { color, element, time };
}
