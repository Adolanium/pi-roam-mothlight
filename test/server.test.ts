// The head script marks the page and sizes a dot before the first paint.
import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { dotSize } from "../contract.ts";
import { THEME_HEAD_SCRIPT } from "../server.ts";

function head(devicePixelRatio: number) {
	const attributes: Record<string, string> = {};
	const style: Record<string, string> = {};
	const documentElement = {
		setAttribute: (name: string, value: string) => {
			attributes[name] = value;
		},
		style: {
			setProperty: (name: string, value: string) => {
				style[name] = value;
			},
		},
	};
	runInNewContext(THEME_HEAD_SCRIPT, { document: { documentElement }, devicePixelRatio });
	return { attributes, style };
}

it("marks the page and gives it the same dot the page facet will", () => {
	for (const ratio of [1, 1.1, 1.25, 1.5, 2, 2.625, 3]) {
		const { attributes, style } = head(ratio);
		assert.deepEqual(attributes, { "data-mothlight": "" });
		assert.deepEqual(style, { "--dot": `${dotSize(ratio)}px` });
	}
});

it("makes a dot a whole number of the screen's pixels, about one CSS pixel", () => {
	for (const ratio of [0.5, 0.9, 1, 1.25, 1.5, 1.75, 2, 2.625, 3]) {
		const pixels = dotSize(ratio) * ratio;
		assert.ok(Math.abs(pixels - Math.round(pixels)) < 1e-9 && pixels >= 1, `${ratio}: ${pixels} pixels`);
		if (ratio >= 1) assert.ok(dotSize(ratio) > 0.66 && dotSize(ratio) < 1.34, `${ratio}: ${dotSize(ratio)}px`);
	}
});
