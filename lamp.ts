// The lamp: one canvas behind the page. It draws when something moved (the light coming on, the pointer carrying the
// lamp, a flame, the page's layout) and rests otherwise; it holds no frame loop of its own.

import { dotSize } from "./contract.ts";
import moonMap from "./dither/moon.webp?url";
import { type Box, findScene, type Point, type Scene } from "./scene.ts";
import { FRAGMENT, GLOW, VERTEX } from "./shader.ts";

/** How long the sun takes to rise on the Moon, and a composer's light to come on or go out. */
const LIGHTING = 1500;
const KINDLING = 260;
/** How much of the way to the pointer the lamp keeps after a second. */
const LAG = 0.004;
/** Between two frames of a flame: a flip book, which is all it needs to be, and light on the machine. */
const FLICKER = 90;
/** How close to a composer the pointer matters to its light, in CSS pixels. */
const HAND = 340;

const outExpo = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));
const from = (b: Box, p: Point) =>
	Math.hypot(Math.max(b.left - p.x, p.x - b.right, 0), Math.max(b.top - p.y, p.y - b.bottom, 0));

/** Lights the lamp on `canvas`; the answer puts it out. Without WebGL 2 the page simply has no picture. */
export function light(canvas: HTMLCanvasElement): () => void {
	const gl = canvas.getContext("webgl2", {
		alpha: true,
		antialias: false,
		premultipliedAlpha: true,
		powerPreference: "low-power",
	});
	if (gl === null) return () => {};
	const ended = new AbortController();
	const { signal } = ended;
	const still = matchMedia("(prefers-reduced-motion: reduce)");
	const dark = matchMedia("(prefers-color-scheme: dark)");
	const root = document.documentElement;

	let program: Program | undefined;
	let map: ImageBitmap | undefined;

	let scene: Scene | undefined;
	let lit = 0; // when the light came on
	let lamp: Point = { x: -1e4, y: -1e4 };
	let pointer: Point | undefined;
	const heat = new WeakMap<Element, { light: number; flame: number }>();
	let frame = 0;
	let last = 0;
	let flicker = 0;

	const wake = () => {
		if (frame === 0 && scene !== undefined && program !== undefined && !document.hidden)
			frame = requestAnimationFrame(draw);
	};

	/** The lamp follows the pointer a little behind it; whether it has arrived. */
	const follow = (goal: Point, step: number): boolean => {
		const keep = still.matches ? 0 : LAG ** (step / 1000);
		lamp = { x: goal.x + (lamp.x - goal.x) * keep, y: goal.y + (lamp.y - goal.y) * keep };
		return Math.hypot(goal.x - lamp.x, goal.y - lamp.y) < 0.4;
	};

	function draw(now: number) {
		frame = 0;
		if (scene === undefined || program === undefined || gl === null) return;
		const step = Math.min(now - last, 50);
		last = now;
		const { set } = program;
		const { moon, fires } = scene;
		const dot = dotSize(devicePixelRatio);
		const width = Math.round(innerWidth / dot);
		const height = Math.round(innerHeight / dot);
		if (canvas.width !== width || canvas.height !== height) {
			canvas.width = width;
			canvas.height = height;
			gl.viewport(0, 0, width, height);
		}
		const dots = (b: Box) => [b.left / dot, b.top / dot, b.right / dot, b.bottom / dot];
		let moving = false;

		if (moon !== undefined) {
			const lighting = still.matches ? 1 : outExpo(Math.min(1, (now - lit) / LIGHTING));
			const goal =
				still.matches || pointer === undefined
					? moon.lamp
					: { x: pointer.x, y: Math.max(pointer.y, moon.shade ?? 0) };
			moving = !follow(goal, step) || lighting < 1;
			gl.uniform3f(set("uPose"), moon.x / dot, moon.y / dot, moon.radius / dot);
			gl.uniform1f(set("uSpread"), moon.spread / dot);
			gl.uniform1f(set("uShade"), (moon.shade ?? 0) / dot);
			gl.uniform1f(set("uLit"), lighting);
			gl.disable(gl.SCISSOR_TEST);
		} else {
			moving = !follow(pointer ?? { x: -1e4, y: -1e4 }, step) && fires.some(({ box }) => from(box, lamp) < HAND);
			const boxes: number[] = [];
			const panes: number[] = [];
			const heats: number[] = [];
			let area: Box | undefined;
			for (const { field, box, pane, lit, burning } of fires) {
				const now = heat.get(field) ?? { light: 0, flame: 0 };
				const pace = still.matches ? 1 : step / KINDLING;
				now.light = toward(now.light, lit || burning ? 1 : 0, pace);
				now.flame = toward(now.flame, burning && !still.matches ? 1 : 0, pace);
				heat.set(field, now);
				moving ||= now.light !== (lit || burning ? 1 : 0) || now.flame !== (burning && !still.matches ? 1 : 0);
				if (now.light === 0) continue;
				boxes.push(...dots(box));
				panes.push(...dots(pane));
				heats.push(now.light, now.flame);
				area = around(area, box, GLOW * dot);
			}
			gl.uniform3f(set("uPose"), 0, 0, 0);
			gl.uniform1i(set("uFires"), heats.length / 2);
			if (heats.length > 0) {
				gl.uniform4fv(set("uFire"), boxes);
				gl.uniform4fv(set("uPane"), panes);
				gl.uniform2fv(set("uHeat"), heats);
			}
			// Only the strip round the composers is worth the machine's while.
			gl.enable(gl.SCISSOR_TEST);
			if (area === undefined) gl.scissor(0, 0, 1, 1);
			else {
				const [left = 0, top = 0, right = 0, bottom = 0] = dots(area).map(Math.round);
				gl.scissor(left, height - bottom, right - left, bottom - top);
			}
			gl.uniform1f(set("uTime"), (Math.floor(now / FLICKER) * (FLICKER / 1000)) % 1000);
			clearTimeout(flicker);
			if (!still.matches && fires.some((fire) => fire.burning)) flicker = window.setTimeout(wake, FLICKER);
		}

		gl.uniform2f(set("uSize"), width, height);
		gl.uniform2f(set("uLamp"), lamp.x / dot, lamp.y / dot);
		const keeps = scene.keeps.flatMap(dots);
		if (keeps.length > 0) gl.uniform4fv(set("uKeep"), keeps);
		gl.uniform1i(set("uKeeps"), scene.keeps.length);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		if (moving) wake();
	}

	/** The two inks as the stylesheet has them now. */
	const ink = () => {
		if (program === undefined) return;
		const style = getComputedStyle(root);
		gl.uniform1f(program.set("uNight"), style.getPropertyValue("--m-night").trim() === "1" ? 1 : 0);
		gl.uniform3fv(program.set("uInk"), rgb(style.getPropertyValue("--m-print")));
		gl.uniform3fv(program.set("uGlow"), rgb(style.getPropertyValue("--m-print-glow")));
		wake();
	};

	// The page around it: what it watches, and the picture that follows.
	const sizes = new ResizeObserver(() => look());
	let watched: readonly Element[] = [];
	const look = () => {
		const next = findScene(document, { width: innerWidth, height: innerHeight });
		if (next?.page !== scene?.page) {
			lit = performance.now();
			if (next?.moon !== undefined) lamp = next.moon.lamp;
		}
		scene = next;
		canvas.hidden = next === undefined;
		const now = next?.watched ?? [];
		if (now.length !== watched.length || now.some((element, i) => element !== watched[i])) {
			sizes.disconnect();
			for (const element of now) sizes.observe(element);
			watched = now;
		}
		wake();
	};
	let looking = 0;
	const lookSoon = () => {
		looking ||= window.setTimeout(() => {
			looking = 0;
			look();
		}, 80);
	};
	const changes = new MutationObserver(lookSoon);

	const begin = () => {
		if (map === undefined) return;
		program = build(gl, map);
		if (program === undefined) return;
		ink();
		look();
	};

	const schemes = new MutationObserver(ink);
	schemes.observe(root, { attributes: true, attributeFilter: ["data-color-scheme"] });
	dark.addEventListener("change", ink, { signal });
	still.addEventListener("change", look, { signal });
	addEventListener("resize", look, { signal });
	addEventListener("scroll", lookSoon, { signal, capture: true, passive: true });
	for (const change of ["focusin", "focusout"] as const) document.addEventListener(change, lookSoon, { signal });
	document.addEventListener("visibilitychange", wake, { signal });
	canvas.addEventListener(
		"webglcontextlost",
		(event) => {
			event.preventDefault();
			program = undefined;
		},
		{ signal },
	);
	canvas.addEventListener("webglcontextrestored", begin, { signal });
	addEventListener(
		"pointermove",
		(event) => {
			if (event.pointerType !== "mouse" || scene === undefined) return;
			const before = pointer;
			pointer = { x: event.clientX, y: event.clientY };
			if (
				scene.moon !== undefined ||
				scene.fires.some(({ box }) => from(box, event) < HAND || (before !== undefined && from(box, before) < HAND))
			)
				wake();
		},
		{ signal, passive: true },
	);
	root.addEventListener(
		"pointerleave",
		() => {
			pointer = undefined;
			wake();
		},
		{ signal },
	);

	fetch(moonMap, { signal })
		.then((answer) => answer.blob())
		.then((blob) => createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" }))
		.then((picture) => {
			if (signal.aborted) return;
			map = picture;
			changes.observe(document.body, { childList: true, subtree: true });
			begin();
		})
		.catch((error: unknown) => {
			// No picture is no fault of the page's: it stands on plain paper.
			if (!signal.aborted) console.warn("Mothlight: the Moon could not be loaded.", error);
		});

	return () => {
		ended.abort();
		cancelAnimationFrame(frame);
		for (const timer of [flicker, looking]) clearTimeout(timer);
		for (const observer of [sizes, changes, schemes]) observer.disconnect();
		map?.close();
		gl.getExtension("WEBGL_lose_context")?.loseContext();
	};
}

const toward = (now: number, goal: number, step: number) =>
	now < goal ? Math.min(goal, now + step) : Math.max(goal, now - step);

/** `area`, grown to hold `box` and `margin` round it. */
function around(area: Box | undefined, box: Box, margin: number): Box {
	const { left, top, right, bottom } = area ?? { left: Infinity, top: Infinity, right: 0, bottom: 0 };
	return {
		left: Math.max(0, Math.min(left, box.left - margin)),
		top: Math.max(0, Math.min(top, box.top - margin)),
		right: Math.max(right, box.right + margin),
		bottom: Math.max(bottom, box.bottom),
	};
}

interface Program {
	/** A uniform's place, by name. */
	readonly set: (name: string) => WebGLUniformLocation | null;
}

function build(gl: WebGL2RenderingContext, map: ImageBitmap): Program | undefined {
	const program = gl.createProgram();
	for (const [kind, source] of [
		[gl.VERTEX_SHADER, VERTEX],
		[gl.FRAGMENT_SHADER, FRAGMENT],
	] as const) {
		const shader = gl.createShader(kind);
		if (shader === null) return undefined;
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
			console.warn("Mothlight:", gl.getShaderInfoLog(shader));
			return undefined;
		}
	}
	gl.bindAttribLocation(program, 0, "at");
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return undefined;
	// biome-ignore lint/correctness/useHookAtTopLevel: WebGL names it so; it is no hook of React's.
	gl.useProgram(program);
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
	gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
	gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, map);
	gl.generateMipmap(gl.TEXTURE_2D);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
	const places = new Map<string, WebGLUniformLocation | null>();
	return {
		set: (name) => {
			const known = places.get(name);
			if (known !== undefined) return known;
			const place = gl.getUniformLocation(program, name);
			places.set(name, place);
			return place;
		},
	};
}

/** `#rrggbb` as three parts of one. */
function rgb(hex: string): [number, number, number] {
	const value = Number.parseInt(hex.trim().slice(1), 16);
	return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}
