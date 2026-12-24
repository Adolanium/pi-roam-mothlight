// Where the picture goes: the Moon on Home and a new session, only light in a conversation, nothing anywhere else.
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import { type Box, findScene } from "../scene.ts";

const DESK = { width: 1920, height: 1080 };

afterEach(() => {
	document.body.replaceChildren();
});

/** Lays `html` out: an element with `data-at="left top right bottom"` measures that, any other nothing. */
function page(html: string) {
	document.body.innerHTML = html;
	for (const element of document.body.querySelectorAll<HTMLElement>("*")) {
		const [left = 0, top = 0, right = 0, bottom = 0] = (element.getAttribute("data-at") ?? "").split(" ").map(Number);
		element.getBoundingClientRect = () => new DOMRect(left, top, right - left, bottom - top);
	}
}

const plain = ({ left, top, right, bottom }: Box) => [left, top, right, bottom];

const START = `
	<div data-coding-start data-at="304 0 1920 1080">
		<div class="chord_1_coding_startHead" data-at="720 260 1500 410"><h2 data-at="956 330 1268 356">What?</h2></div>
		<div data-composer-field data-at="712 424 1512 506"></div>
		<div data-composer-footer data-at="712 506 1512 540"><button data-at="720 514 936 536">Model</button></div>
	</div>`;

it("puts the Moon under a new session's composer, whole, with the composer for a lamp", () => {
	page(START);
	const scene = findScene(document, DESK);
	const moon = scene?.moon;
	assert.ok(scene && moon);
	assert.equal(moon.x, 1112);
	assert.deepEqual(moon.lamp, { x: 1112, y: 506 });
	assert.equal(moon.shade, 506);
	assert.ok(moon.y - moon.radius >= 540, "below the footer");
	assert.ok(moon.y + moon.radius <= 1080, "above the window's edge");
	assert.ok(moon.x - moon.radius >= 712 && moon.x + moon.radius <= 1512, "no wider than the composer");
	assert.deepEqual(scene.keeps.map(plain), [
		[720, 514, 936, 536],
		[956, 330, 1268, 356],
	]);
	assert.deepEqual(scene.fires, []);
});

it("draws no Moon where there is no room for one", () => {
	page(START);
	assert.equal(findScene(document, { width: 1920, height: 640 }), undefined);
});

const HOME = `
	<div data-home-app data-phase="returning" data-at="0 64 1920 1080">
		<div data-home-welcome><h1 data-at="800 170 1176 216">Welcome</h1></div>
		<button class="chord_2_app_tile_tile" data-at="505 318 951 452">Coding</button>
		<section data-act-panel data-at="1000 318 1415 670">Models</section>
	</div>`;

it("puts the Moon behind Home's cards on a desk, below them and whole on a phone", () => {
	page(HOME);
	const desk = findScene(document, DESK)?.moon;
	assert.ok(desk);
	assert.equal(desk.x, 960);
	assert.ok(desk.y - desk.radius >= 216, "below the greeting");
	assert.ok(desk.radius * 2 > 1415 - 505, "wider than the cards that stand before it");
	const phone = findScene(document, { width: 390, height: 1400 })?.moon;
	assert.ok(phone);
	assert.ok(phone.y - phone.radius >= 670, "below the last card");
	assert.ok(phone.y + phone.radius <= 1400, "above the window's edge");
	assert.ok(phone.radius <= 195, "no wider than the phone");
});

it("leaves Home's first run alone", () => {
	page(HOME.replace("returning", "first-run"));
	assert.equal(findScene(document, DESK), undefined);
});

const CHAT = (inside: string) => `
	<div data-pane-body data-at="304 40 1920 1080">
		<div data-main-foot data-at="728 948 1496 1080">
			<div class="chord_3_coding_dockLine" data-at="728 916 1496 940"><button data-at="1477 916 1500 940">Share</button></div>
			<div data-composer data-at="712 948 1512 1070">
				<div data-composer-field data-at="712 948 1512 1032"><textarea></textarea>${inside}</div>
			</div>
		</div>
	</div>`;

it("gives a conversation light and no Moon: on with the cursor, aflame while Pi works", () => {
	page(CHAT(""));
	const rest = findScene(document, DESK);
	assert.equal(rest?.moon, undefined);
	assert.deepEqual(
		rest?.fires.map(({ lit, burning }) => ({ lit, burning })),
		[{ lit: false, burning: false }],
	);
	assert.deepEqual(
		rest?.fires.map(({ pane }) => plain(pane)),
		[[304, 40, 1920, 1080]],
	);
	assert.deepEqual(rest?.keeps.map(plain), [[1477, 916, 1500, 940]]);

	document.querySelector("textarea")?.focus();
	assert.equal(findScene(document, DESK)?.fires[0]?.lit, true);

	page(CHAT("<button data-composer-stop>Stop</button>"));
	assert.equal(findScene(document, DESK)?.fires[0]?.burning, true);
});

it("shows nothing on a page without a composer", () => {
	page('<div data-pane-body data-at="304 40 1920 1080"><p data-at="304 40 900 80">Settings</p></div>');
	assert.equal(findScene(document, DESK), undefined);
});
