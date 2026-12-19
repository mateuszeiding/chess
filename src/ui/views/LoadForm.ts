/**
 * A labelled text field with a "Load" button and a list of reasons why the
 * text was rejected. The FEN field and the PGN area are each composed of one;
 * it knows neither of them.
 */
export class LoadForm {
	readonly element = document.createElement("form");
	private readonly field: HTMLInputElement | HTMLTextAreaElement;
	private readonly reasons = document.createElement("ul");

	/** `load` tries to use the text and returns why it cannot, or nothing. */
	constructor(
		name: string,
		field: HTMLInputElement | HTMLTextAreaElement,
		load: (text: string) => readonly string[],
	) {
		this.field = field;
		this.field.spellcheck = false;
		this.field.autocomplete = "off";
		const label = document.createElement("label");
		label.append(name, this.field);
		const submit = document.createElement("button");
		submit.textContent = "Load";
		this.reasons.setAttribute("role", "alert");

		this.element.className = "load-form";
		this.element.append(label, submit, this.reasons);
		this.element.addEventListener("submit", (event) => {
			event.preventDefault();
			this.showReasons(load(this.field.value));
		});
	}

	/** Replaces the text, typed or not, and forgets the reasons. */
	show(text: string): void {
		this.field.value = text;
		this.showReasons([]);
	}

	private showReasons(reasons: readonly string[]): void {
		this.reasons.replaceChildren(
			...reasons.map((reason) => {
				const item = document.createElement("li");
				item.textContent = reason;
				return item;
			}),
		);
	}
}
