import { startApp } from "./ui/startApp";
import "./ui/ui.scss";

const root = document.querySelector<HTMLElement>("#app");
if (root === null) {
	throw new Error("#app not found");
}
startApp(root);
