// What the lamp shows on a page, read from the page as it stands. Home and a new session have the Moon; a conversation
// is for reading, and has only the light round the composer you are in, or that Pi is answering from.

import { FIRES, KEEPS } from "./shader.ts";

/** A box in CSS pixels of the window. */
export interface Box {
	readonly left: number;
	readonly top: number;
	readonly right: number;
	readonly bottom: number;
}

export interface Point {
	readonly x: number;
	readonly y: number;
}

/** The Moon, by its middle, and the lamp that is its sun. In CSS pixels. */
export interface Moon extends Point {
	readonly radius: number;
	/** Where the lamp hangs when no pointer carries it. */
	readonly lamp: Point;
	/** How far the lamp's own light spreads round it. */
	readonly spread: number;
	/** The height the light falls from, for a lamp with a shade: neither light nor lamp goes above it. */
	readonly shade?: number;
}

/** A composer that gives light: its box, the pane it stays inside, and what it is doing. */
export interface Fire {
	readonly field: Element;
	readonly box: Box;
	readonly pane: Box;
	/** The cursor is in it. */
	readonly lit: boolean;
	/** Pi is at work. */
	readonly burning: boolean;
}

export interface Scene {
	/** The page it belongs to; a new one lights the lamp anew. */
	readonly page: Element;
	readonly moon?: Moon;
	readonly fires: readonly Fire[];
	/** Words to stay clear of. */
	readonly keeps: readonly Box[];
	/** The elements whose size or place moves the picture. */
	readonly watched: readonly Element[];
}

type Size = { readonly width: number; readonly height: number };

/** The least height the Moon is worth drawing in. */
const LEAST = 150;
/** Narrower than this, Pi Roam stacks Home's cards. */
const PHONE = 768;

const box = (element: Element): Box => element.getBoundingClientRect();
const all = (root: ParentNode, selector: string) => [...root.querySelectorAll(selector)];
const seen = (b: Box) => b.right - b.left > 1 && b.bottom - b.top > 1;
const words = (elements: readonly Element[]) => elements.map(box).filter(seen).slice(0, KEEPS);

/** The scene for the page as it stands, if it has one. */
export function findScene(root: ParentNode, window: Size): Scene | undefined {
	const chrome = all(root, "[data-title-bar-slot] > *");
	const start = root.querySelector("[data-coding-start]");
	if (start !== null) return underComposer(start, chrome, window);
	const home = root.querySelector('[data-home-app][data-phase="returning"]');
	if (home !== null) return behindCards(home, chrome, window);
	return roundComposers(root);
}

/** A new session: the composer is the lamp, and the Moon hangs under it. */
function underComposer(page: Element, chrome: readonly Element[], window: Size): Scene | undefined {
	const field = page.querySelector("[data-composer-field]");
	if (field === null) return undefined;
	const footer = page.querySelector("[data-composer-footer]");
	const at = box(field);
	const from = Math.max(at.bottom, footer === null ? 0 : box(footer).bottom) + 14;
	const room = Math.min(box(page).bottom, window.height) - from;
	const width = at.right - at.left;
	if (room < LEAST || width < 1) return undefined;
	const radius = Math.min((room - 12) / 2, width / 2);
	const x = (at.left + at.right) / 2;
	return {
		page,
		moon: { x, y: from + radius, radius, lamp: { x, y: at.bottom }, spread: radius * 1.43, shade: at.bottom },
		fires: [],
		keeps: words([
			...all(page, "[data-composer-footer] > *"),
			...all(page, '[class*="coding_startHead"] > *'),
			...chrome,
		]),
		watched: footer === null ? [page, field] : [page, field, footer],
	};
}

/** Home: the Moon rises behind the cards, too big for the window, and the lamp hangs over them. */
function behindCards(page: Element, chrome: readonly Element[], window: Size): Scene | undefined {
	const cards = all(page, '[class*="app_tile_tile"], [data-act-panel], [data-home-models]');
	const greeting = all(page, "[data-home-welcome] > *");
	const boxes = cards.map(box).filter(seen);
	if (boxes.length === 0) return undefined;
	const phone = window.width < PHONE;
	// A phone's cards fill its width: there the Moon takes what is left below them, whole.
	const over = phone ? boxes : greeting.map(box).filter(seen);
	const from =
		over.length === 0 ? Math.min(...boxes.map((b) => b.top)) - 40 : Math.max(...over.map((b) => b.bottom)) + 12;
	const room = window.height - from;
	const radius = phone ? Math.min(room * 0.48, window.width * 0.46) : Math.min(room * 0.85, window.width * 0.37);
	if (room < LEAST) return undefined;
	const x = window.width / 2;
	return {
		page,
		moon: { x, y: from + radius, radius, lamp: { x, y: from + radius * 0.16 }, spread: radius * 0.9 },
		fires: [],
		keeps: words([...greeting, ...chrome]),
		watched: [page, ...cards],
	};
}

/** A conversation: light round each composer in use, clear of whatever the dock has standing over it. */
function roundComposers(root: ParentNode): Scene | undefined {
	const docks = all(root, "[data-main-foot]:has([data-composer-field])").filter((dock) => seen(box(dock)));
	const page = docks[0];
	if (page === undefined) return undefined;
	const fields = docks.flatMap((dock) => all(dock, "[data-composer-field]").slice(0, 1));
	return {
		page,
		fires: fields.slice(0, FIRES).map((field) => ({
			field,
			box: box(field),
			pane: box(field.closest("[data-pane-body]") ?? document.documentElement),
			lit: field.matches(":focus-within"),
			burning: field.querySelector("[data-composer-stop]") !== null,
		})),
		keeps: words(
			docks.flatMap((dock) =>
				all(dock, ':scope > :not([data-composer], [class*="dockLine"]), [class*="dockLine"] > *'),
			),
		),
		watched: [...docks, ...fields],
	};
}
