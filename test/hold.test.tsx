// The page hold: what the plugin puts on the page while it is on, and that it takes all of it away.
import assert from "node:assert/strict";
import { it } from "node:test";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MothlightHold } from "../web.tsx";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
// This page draws nothing; a browser without WebGL 2 answers the same.
HTMLCanvasElement.prototype.getContext = () => null;

it("marks the page and hangs one hidden canvas behind it, and lifts both when it goes", async () => {
	const root = document.documentElement;
	const place = document.createElement("div");
	const page = createRoot(place);
	await act(async () => page.render(<MothlightHold />));
	assert.ok(root.hasAttribute("data-mothlight"));
	assert.equal(root.style.getPropertyValue("--dot"), "1px");
	const canvases = document.querySelectorAll("[data-mothlight-lamp]");
	assert.equal(canvases.length, 1);
	assert.equal(canvases[0]?.getAttribute("aria-hidden"), "true");

	await act(async () => page.unmount());
	assert.equal(root.hasAttribute("data-mothlight"), false);
	assert.equal(root.style.getPropertyValue("--dot"), "");
	assert.equal(document.querySelectorAll("[data-mothlight-lamp]").length, 0);
});
