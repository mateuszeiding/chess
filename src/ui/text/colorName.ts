import type { Color } from "../../model/Piece";

/** The side as the player reads it: "White" or "Black". */
export function colorName(color: Color): string {
	return color === "white" ? "White" : "Black";
}
