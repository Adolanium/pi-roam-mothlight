// The stylesheet's promises: words are legible on every paper they stand on, dither is one bit deep, and every name it
// takes from Pi Roam is still one of Pi Roam's.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { glob } from "node:fs/promises";
import { basename, join, sep } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const css = read("../theme.css").replace(/\/\*[\s\S]*?\*\//g, "");
const tiles = read("../dither/tiles.css");

/** A palette entry, `day` or `night`, through any `var()` and `light-dark()` on the way. */
function colour(scheme: "day" | "night", value: string): string {
	const text = value.trim();
	if (/^#[0-9a-f]{6}$/.test(text)) return text;
	const named = /^var\((--[a-z0-9-]+)\)$/.exec(text)?.[1];
	if (named !== undefined) {
		const found = new RegExp(`${named}:\\s*([^;]+);`).exec(css)?.[1];
		assert.ok(found, `${named} is not set`);
		return colour(scheme, found);
	}
	const pair = /^light-dark\((.+?\)?), ?(.+)\)$/.exec(text);
	assert.ok(pair?.[1] && pair[2], `not a plain colour: ${text}`);
	return colour(scheme, scheme === "day" ? pair[1] : pair[2]);
}

function luminance(hex: string): number {
	const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
		const part = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
		return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
	const [low = 0, high = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
	return (high + 0.05) / (low + 0.05);
}

for (const scheme of ["day", "night"] as const) {
	const ratio = (front: string, back: string) =>
		contrast(colour(scheme, `var(${front})`), colour(scheme, `var(${back})`));

	it(`keeps every voice legible on every paper, by ${scheme}`, () => {
		const voices = ["ink", "soft", "faint", "lamp", "red", "green", "gold", "blue", "violet", "teal"];
		for (const voice of voices)
			for (const paper of ["paper", "sheet", "well"]) {
				const found = ratio(`--m-${voice}`, `--m-${paper}`);
				assert.ok(found >= 4.5, `${voice} on ${paper}: ${found.toFixed(2)}`);
			}
		for (const [front, back] of [
			["--m-ink", "--m-said"],
			["--m-soft", "--m-said"],
			["--m-on-glow", "--m-glow"],
			["--m-on-glow", "--m-glow-hi"],
			["--m-on-glow", "--m-glow-lo"],
			["--m-paper", "--m-ink"],
		] as const)
			assert.ok(ratio(front, back) >= 4.5, `${front} on ${back}: ${ratio(front, back).toFixed(2)}`);
		assert.ok(ratio("--m-edge", "--m-paper") >= 3, "a control's edge stands out from the page");
	});
}

it("bakes its pieces one bit deep: whole dots, none of them see-through", () => {
	const pieces = [...tiles.matchAll(/--([a-z0-9-]+): url\("(\.\/tiles\/[^"]+\.png)"\)/g)];
	assert.ok(pieces.length > 10);
	for (const [, name, path = ""] of pieces) {
		const png = readFileSync(new URL(path, new URL("../dither/tiles.css", import.meta.url)));
		assert.equal(png[25], 3, `${name} is an indexed picture`);
		const chunk = (type: string) => {
			const at = png.indexOf(type, 8, "latin1");
			assert.ok(at > 0, `${name} has a ${type} chunk`);
			return png.subarray(at + 4, at + 4 + png.readUInt32BE(at - 4));
		};
		assert.ok(
			chunk("tRNS").every((alpha) => alpha === 0 || alpha === 255),
			`${name} has a half-clear dot`,
		);
		const rows = inflateSync(chunk("IDAT"));
		assert.ok(
			rows.some((byte) => byte !== 0),
			`${name} is not empty`,
		);
	}
});

it("takes pictures and fonts only from its own folder, as Pi Roam's build asks", () => {
	for (const [, address = ""] of `${css}\n${tiles}`.matchAll(/url\("([^"]+)"\)/g)) assert.match(address, /^\.\//);
});

it("uses every baked piece, and only pieces and names that exist", () => {
	const set = new Set([...`${css}\n${tiles}`.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((match) => match[1]));
	const used = new Set([...css.matchAll(/var\((--[a-z0-9-]+)/g)].map((match) => match[1]));
	for (const name of used)
		assert.ok(set.has(name) || name?.startsWith("--semantic-"), `${name} is used but never set`);
	for (const [, name] of tiles.matchAll(/(--[a-z0-9-]+):/g))
		assert.ok(used.has(name), `${name} is baked but never used`);
});

/** The class names Pi Roam's pages wear, without the hash each build gives them. */
async function classNames(): Promise<string> {
	const entry = fileURLToPath(import.meta.resolve("@earendil-works/pi-roam/v1"));
	const roam = entry.slice(0, entry.lastIndexOf(`${sep}dist${sep}`));
	// Beside it in a flat install, inside it otherwise.
	const elanor = [join(roam, "..", "elanor-react"), join(roam, "node_modules/@earendil-works/elanor-react")].find(
		existsSync,
	);
	assert.ok(elanor);
	const names: string[] = [];
	for await (const file of glob("**/*.module.css", { cwd: join(roam, "plugins") })) {
		const prefix = basename(file, ".module.css").replaceAll("-", "_");
		const sheet = readFileSync(join(roam, "plugins", file), "utf8");
		// A separator closes each name, as the space or quote after a class does on the page.
		for (const [, name] of sheet.matchAll(/\.([a-zA-Z][\w-]*)/g)) names.push(`_${prefix}_${name}_ `);
	}
	const sheet = readFileSync(join(elanor, "dist", "elanor.min.css"), "utf8");
	for (const [, name] of sheet.matchAll(/\.([a-z-]+-module_[a-zA-Z0-9]+__)/g)) names.push(`${name} `);
	return names.join("");
}

/** Parts that are another plugin's: the rows of @dbachelder/pi-roam-threads. */
const GUESTS = ["session_row_row"];

it("names only parts Pi Roam still has", async () => {
	const names = await classNames();
	const fragments = new Set([...css.matchAll(/\[class\*="([^"]+)"\]/g)].map((match) => match[1] ?? ""));
	assert.ok(fragments.size > 20);
	const missing = [...fragments].filter((fragment) => !names.includes(fragment) && !GUESTS.includes(fragment));
	assert.deepEqual(missing, []);
});

it("lets still pages be still, and leaves forced colours alone", () => {
	assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
	assert.match(css, /@media \(forced-colors: active\)/);
});
