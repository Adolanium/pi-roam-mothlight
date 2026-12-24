// The theme's shared names: what it stamps on the page. Data only; every facet imports it.

/** The attribute on <html> while Mothlight's stylesheet is in charge. */
export const MOTH_ATTR = "data-mothlight";

/** The attribute on the canvas behind the page. */
export const LAMP_ATTR = "data-mothlight-lamp";

/** The custom property on <html> with the size of a dot. */
export const DOT = "--dot";

/** The size of a dot in CSS pixels: a whole number of the screen's own pixels, about one CSS pixel. */
export function dotSize(ratio: number): number {
	return Math.max(1, Math.round(ratio)) / ratio;
}
