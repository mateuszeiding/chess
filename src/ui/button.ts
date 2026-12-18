/**
 * A button that only acts when clicked; it never submits a form. A key held
 * down acts once, so it cannot open a question and answer it in one go.
 */
export function button(label: string, onClick: () => void): HTMLButtonElement {
	const element = document.createElement("button");
	element.type = "button";
	element.textContent = label;
	element.addEventListener("click", onClick);
	element.addEventListener("keydown", (event) => {
		if (event.repeat) {
			event.preventDefault();
		}
	});
	return element;
}
