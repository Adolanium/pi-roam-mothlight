// The plugin's texts people read: its title and one-line description.

import { ditherPlugin } from "./plugin.ts";

export const messages = ditherPlugin.messages({
	en: {
		title: "Mothlight",
		tagline: "A one-bit dither theme: two inks, one lamp, and the Moon it lights.",
	},
	de: {
		title: "Mothlight",
		tagline: "Ein 1-Bit-Dither-Theme: zwei Tinten, eine Lampe und der Mond, den sie beleuchtet.",
	},
});
