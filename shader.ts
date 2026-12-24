// The picture behind the page, one dot per pixel of the canvas: the Moon (dither/moon.webp), one lamp for its sun, and a
// Bayer matrix that decides. Every dot is ink, lamp or nothing; there is no grey, and no opacity in between.

export const VERTEX = `#version 300 es
in vec2 at;
void main() { gl_Position = vec4(at, 0.0, 1.0); }`;

/** The most text blocks one picture keeps clear of. */
export const KEEPS = 8;
/** The most composers alight at once. */
export const FIRES = 4;
/** How far a composer's light reaches, in dots. `theme.css` keeps that much above it free of rows. */
export const GLOW = 32;
/** How the map was baked (art/moon.py): the disc's part of its picture's width, and the most a lean can say. */
const DISC = "0.984";
const LEAN = "0.6";

export const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uMoon;   // three pictures side by side: how the ground leans right, how it leans up, its tone
uniform vec2 uSize;        // the canvas, in dots
uniform vec3 uPose;        // the Moon's middle (x, y) and its radius, in dots; no Moon where that is 0
uniform float uSpread;     // how far the lamp's own light spreads, in dots
uniform vec2 uLamp;        // the lamp, in dots
uniform float uShade;      // the lampshade's rim: above it the light fades (0 for a bare lamp), in dots
uniform float uLit;        // how far the light has come, 0 to 1
uniform float uNight;      // 1 on dark paper, 0 on light
uniform vec3 uInk;
uniform vec3 uGlow;
uniform float uTime;       // seconds, in steps
uniform vec4 uKeep[${KEEPS}]; // words to stay clear of: left, top, right, bottom, in dots
uniform int uKeeps;
uniform vec4 uFire[${FIRES}]; // composers: left, top, right, bottom, in dots
uniform vec4 uPane[${FIRES}]; // and the pane each stays inside
uniform vec2 uHeat[${FIRES}]; // how bright, and how much of a flame
uniform int uFires;
out vec4 dot_;

// 16x16: the 8x8 weave with four times the steps, so that light thins out instead of ending in a ring.
float bayer(ivec2 p) {
	int v = 0;
	for (int i = 0; i < 4; i++) {
		int x = (p.x >> i) & 1, y = (p.y >> i) & 1;
		v += ((x ^ y) * 2 + y) << (2 * (3 - i));
	}
	return (float(v) + 0.5) / 256.0;
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

float fires(vec2 p) {
	float light = 0.0;
	for (int i = 0; i < uFires; i++) {
		vec4 b = uFire[i];
		if (any(lessThan(p, uPane[i].xy)) || any(greaterThan(p, uPane[i].zw)) || p.y > b.w) continue;
		vec2 gap = max(max(b.xy - p, p - b.zw), 0.0);
		float d = length(gap);
		if (d == 0.0 || d > ${GLOW}.0) continue;
		// The hand draws the light towards it; a flame has tongues, and they climb.
		float hand = exp(-dot(p - uLamp, p - uLamp) / 16000.0);
		float along = p.x + (p.y - b.y) * (p.x < b.x ? -1.0 : 1.0);
		float tongues = noise(vec2(along / 19.0, uTime * 1.7 + d / 26.0)) * 0.65 + noise(vec2(along / 7.0, uTime * 2.9 + d / 14.0)) * 0.35;
		float reach = ${GLOW}.0 * mix(0.62 + 0.38 * hand, 0.42 + 0.95 * tongues, uHeat[i].y);
		float fall = clamp(1.0 - d / reach, 0.0, 1.0);
		float foot = smoothstep(0.0, 34.0, b.w - p.y);
		light = max(light, uHeat[i].x * (0.5 + 0.24 * hand + 0.24 * uHeat[i].y) * pow(fall, 1.5) * foot);
	}
	return light;
}

// A shade sharper than its size asks for: the dither softens it again.
float moon(vec2 uv, float picture) { return texture(uMoon, vec2((uv.x + picture) / 3.0, uv.y), -0.7).r; }

void main() {
	vec2 p = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
	ivec2 cell = ivec2(p);
	float t = bayer(cell);

	// Light stops short of words: whatever is read stands on flat paper.
	float clear = 1.0;
	for (int i = 0; i < uKeeps; i++) {
		vec2 gap = max(max(uKeep[i].xy - p, p - uKeep[i].zw), 0.0);
		clear *= smoothstep(4.0, uPose.z > 0.0 ? 36.0 : 16.0, length(gap));
	}

	if (uPose.z == 0.0) {
		dot_ = fires(p) * clear > t ? vec4(uGlow, 1.0) : vec4(0.0);
		return;
	}

	// The ball, seen from far off: right, up, and towards the eye.
	vec2 q = (p - uPose.xy) / uPose.z * vec2(1.0, -1.0);
	float r = length(q);
	bool ball = r < 1.0;
	vec3 up = vec3(q, sqrt(max(1.0 - r * r, 0.0)));

	// The lamp hangs before the Moon: over its face it makes it full, and the farther off, the thinner the crescent.
	// The light comes on as a sunrise, from behind.
	vec2 off = (uLamp - uPose.xy) / uPose.z * vec2(1.0, -1.0);
	float far = length(off);
	vec3 sun = normalize(vec3(off, 1.15 - 0.42 * far - 0.06 * far * far - 3.0 * (1.0 - uLit)));

	float lum = 0.0;
	float warm = 0.0;
	if (ball) {
		vec2 uv = vec2(q.x, -q.y) * 0.5 * ${DISC} + 0.5;
		vec2 lean = vec2(moon(uv, 0.0), moon(uv, 1.0)) * 2.0 - 1.0;
		float tone = smoothstep(0.12, 0.8, moon(uv, 2.0));
		vec2 n = q + lean * abs(lean) * ${LEAN};
		vec3 ground = vec3(n, sqrt(max(1.0 - dot(n, n), 0.0)));
		float fall = max(dot(ground, sun), 0.0);
		// Dust throws light back the way it came, so the Moon's edge is as bright as its middle (Lommel and Seeliger).
		float dust = 1.2 * fall / (fall + max(up.z, 0.05)) + 0.4 * fall;
		float day = clamp(dot(up, sun) * 7.0 + 0.9, 0.0, 1.0);
		lum = dust * day * (0.24 + 0.88 * tone);
		// Low over the edge the lamp colours the ground below it; from right above, the Moon is all its own.
		warm = 0.85 * exp(-pow(length(q - off) / 0.46, 2.0)) * smoothstep(0.55, 1.0, far) * day;
	}

	float d = length(uLamp - p) / uSpread;
	float reached = smoothstep(0.0, 0.7, uLit * 3.4 - d);
	float shade = uShade > 0.0 ? smoothstep(-0.3, 0.0, (p.y - uShade) / uSpread) : 1.0;
	float halo = ball ? 0.0 : max(0.0, 0.56 * exp(-pow(d / 0.40, 1.2)) - 0.004) * reached * shade * clear;

	vec3 colour = uInk;
	bool on = false;
	if (ball) {
		// By day the print is a positive: ink for the Moon's night, bare paper where the lamp falls, and a line round it.
		if (uNight > 0.5) on = (lum + 0.02) * clear > t;
		else on = (r > 1.0 - 1.2 / uPose.z ? 1.0 : 0.97 - pow(lum, 0.72)) * clear > t;
		if (warm * clear > bayer(cell + ivec2(3, 5)) && (on || uNight < 0.5)) { on = true; colour = uGlow; }
	} else if (halo > t) {
		on = true;
		colour = uGlow;
	}
	dot_ = on ? vec4(colour, 1.0) : vec4(0.0);
}`;
