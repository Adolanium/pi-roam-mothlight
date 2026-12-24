// The head script: stamp the theme's attribute and the size of a dot on <html> before the first paint, so a page never
// flashes the default white. The page hold in web.tsx keeps both while it is mounted.
import { defineFacet } from "@earendil-works/pi-roam/v1";
import { PageHeadScripts } from "@earendil-works/pi-roam/v1/server";
import { DOT, MOTH_ATTR } from "./contract.ts";

/** The plain script the page head runs before its first paint; the arithmetic is `dotSize`'s (contract.ts). */
export const THEME_HEAD_SCRIPT = `{
	const root = document.documentElement;
	root.setAttribute(${JSON.stringify(MOTH_ATTR)}, "");
	root.style.setProperty(${JSON.stringify(DOT)}, Math.max(1, Math.round(devicePixelRatio)) / devicePixelRatio + "px");
}`;

export default defineFacet((_host, self) => {
	self.contribute(PageHeadScripts, { source: THEME_HEAD_SCRIPT, when: "always" });
});
