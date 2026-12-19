import { button } from "./button";

/** One button of a question: what it says and what choosing it means. */
export interface Answer<T> {
	readonly label: string;
	readonly value: T;
}

/**
 * The one place that asks the players something (UI spec, decision 4). A
 * modal `<dialog>`: nothing else can be clicked while it is open, so there is
 * at most one question at a time. Knows nothing about chess.
 *
 * The game can end while a question is open, because time runs out; then
 * `dismiss` closes it.
 */
export class Dialog {
	/** To be placed on the page once. */
	readonly element = document.createElement("dialog");
	/** Cancels the open question; `null` when there is none. */
	private cancel: (() => void) | null = null;

	/**
	 * Shows `question` with one button per answer. Resolves to the value of
	 * the chosen answer, or `null` when the player pressed Esc or the question
	 * was dismissed.
	 */
	ask<T>(question: string, answers: readonly Answer<T>[]): Promise<T | null> {
		return new Promise((resolve) => {
			const listening = new AbortController();
			const finish = (value: T | null) => {
				listening.abort();
				this.cancel = null;
				this.element.close();
				resolve(value);
			};

			this.cancel = () => finish(null);

			const text = document.createElement("p");
			text.textContent = question;
			const buttons = document.createElement("div");
			buttons.className = "buttons";
			buttons.append(
				...answers.map(({ label, value }) =>
					button(label, () => finish(value)),
				),
			);
			this.element.replaceChildren(text, buttons);
			this.element.setAttribute("aria-label", question);

			const { signal } = listening;
			this.element.addEventListener("cancel", () => finish(null), { signal });
			// A browser may close on Esc without "cancel". "close" arrives a frame
			// late, so one from the previous question can come while this is open.
			this.element.addEventListener(
				"close",
				() => {
					if (!this.element.open) {
						finish(null);
					}
				},
				{ signal },
			);
			this.element.showModal();
		});
	}

	/** Closes the open question as if by Esc; does nothing if there is none. */
	dismiss(): void {
		this.cancel?.();
	}
}
