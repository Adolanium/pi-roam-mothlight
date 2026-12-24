# Mothlight

A one-bit dither theme for Pi Roam. Two inks and one lamp: night's paper is day's ink, and the lamp is amber in both.
Every shade between them is a pattern of whole dots, never a grey, a blur or a half-clear pixel.

Dither means light here, and nothing else. It falls off an edge, spills round a raised sheet and lights the Moon. It
never runs under words: whatever is read stands on flat paper.

## Install

```sh
pi-roam plugin install git:github.com/Adolanium/pi-roam-mothlight
```

It needs Pi Roam 1.10 or newer. Pictures of it are at <https://github.com/Adolanium/pi-roam-mothlight>.

## What you see

- **A new session.** The composer is the lamp, and the Moon hangs under it. Your pointer carries the lamp: over the
  Moon's face it makes it full, and the farther off you go, the thinner the crescent. The ground is the real one, and
  its craters throw their shade away from the light.
- **Home.** The same Moon, rising behind the cards, too big for the window; whole and below them on a phone.
- **A conversation.** No picture, only light round the composer you are in. It leans towards your pointer, and burns for
  as long as Pi is at work. Rows come apart into dots before they reach it.
- **Everything else.** Menus and dialogs dissolve in dot by dot inside a dotted halo, the page behind a dialog shows
  through every fourth dot, the option under the pointer is printed the other way round, and scrollbars are strips of
  checkerboard. Titles, times and figures are set in Departure Mono, at multiples of the 11 pixels it is drawn on.

Mothlight has no settings. It follows Pi's appearance (Light, Dark or System) and is on while the plugin is:
`pi-roam plugin off|on mothlight.dither`. With reduced motion, nothing moves by itself and the lamp hangs still. Without
WebGL 2 the page has no Moon and no light, and is otherwise the same.

## How it is made

| File | What it holds |
| --- | --- |
| `theme.css` | The palette, Elanor's semantic tokens re-inked, and the rules for each part of the page |
| `lamp.ts` | The canvas behind the page: when it draws, and what moves |
| `shader.ts` | The picture: light, relief and a 16x16 Bayer matrix |
| `scene.ts` | Where the Moon and the light go on each page, and which words they keep clear of |
| `art/moon.py` | Bakes the Moon's near side, from NASA's heights and pictures of it, into `dither/moon.webp` |
| `art/tiles.py` | Bakes the small pieces (ramps, tones, halos, the working Moon) into `dither/tiles/` and `dither/tiles.css` |
| `server.ts`, `web.tsx` | Mark the page before its first paint, and hold the theme while the plugin is on |

A dot (`--dot`) is a whole number of the screen's own pixels, about one CSS pixel, so the pattern stays crisp at any
scaling or zoom.

`dither/` is generated and committed. After a change to a `-edge`, `-haze` or `-glow` colour in `theme.css` (the
halos carry theirs), bake the pieces again, with Python, NumPy and Pillow. The Moon needs SciPy too, and a folder with
the two maps that `art/moon.py` names:

```sh
python art/tiles.py
python art/moon.py <folder with the maps>
```

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
npm run test:page
```

The tests check, among other things, that every colour of text is legible on every paper, and that every class name the
theme leans on still exists in the installed Pi Roam.

`@earendil-works/pi-roam` is pinned to a version that is on npm. Keep it so: npm resolves development dependencies even
where it doesn't install them, so with a version it can't find, nobody could install the plugin.

## Whose Moon it is

The heights are from the laser altimeter (LOLA) and the brightness from the camera (LROC) of NASA's Lunar Reconnaissance
Orbiter; the brightness map is from the "CGI Moon Kit" of NASA's Scientific Visualization Studio. Both are free to use.

## Licences

Mothlight is under the MIT licence: `LICENSE`. Departure Mono, by Helena Zhang, is under the SIL Open Font License:
`fonts/OFL.txt`.
