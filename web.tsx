// The page facet: bring in the stylesheet, and hold the theme's attribute, its dot size and the canvas behind the page
// for as long as the plugin is loaded. The server facet stamps the first two in the head, before the first paint.
import { defineFacet } from "@earendil-works/pi-roam/v1";
import { pageHold } from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect } from "react";
import { DOT, dotSize, LAMP_ATTR, MOTH_ATTR } from "./contract.ts";
import { light } from "./lamp.ts";
import "./dither/tiles.css";
import "./theme.css";

export default defineFacet((_host, self) => {
	pageHold(self, MothlightHold);
});

/** Keeps Mothlight on the page while its code is; a reload or switch-off lifts it cleanly. */
export function MothlightHold() {
	useLayoutEffect(() => {
		const root = document.documentElement;
		// Zooming the page, or taking the window to another screen, changes how many pixels a dot is.
		const size = () => root.style.setProperty(DOT, `${dotSize(devicePixelRatio)}px`);
		root.setAttribute(MOTH_ATTR, "");
		size();
		addEventListener("resize", size);

		// Made here and not rendered: a canvas whose light went out can't be lit again.
		const canvas = document.createElement("canvas");
		canvas.setAttribute(LAMP_ATTR, "");
		canvas.setAttribute("aria-hidden", "true");
		canvas.hidden = true;
		document.body.append(canvas);
		const putOut = light(canvas);

		return () => {
			putOut();
			canvas.remove();
			removeEventListener("resize", size);
			root.style.removeProperty(DOT);
			root.removeAttribute(MOTH_ATTR);
		};
	}, []);
	return null;
}
