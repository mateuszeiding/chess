/**
 * A part of the screen. It receives what it draws in its constructor and does
 * not know other views or who calls `render` (UI spec, decision 3).
 */
export interface View {
	/** The view's own element; its place on the page is not its business. */
	readonly element: HTMLElement;
	/**
	 * Draws the complete current state. Never relies on what the previous
	 * render left behind.
	 */
	render(): void;
}
