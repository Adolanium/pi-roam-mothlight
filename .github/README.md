<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="pictures/hero-night-still.png">
    <source media="(prefers-reduced-motion: reduce)" srcset="pictures/hero-day-still.png">
    <source media="(prefers-color-scheme: dark)" srcset="pictures/hero-night.webp">
    <img src="pictures/hero-day.webp" width="800" alt="Mothlight, a one-bit dither theme for Pi Roam. An amber lamp goes round the Moon, from full to eclipse and back.">
  </picture>
</p>

Mothlight prints [Pi Roam](https://pi.dev) in two inks and lights it with one lamp. Night's paper is day's ink, the lamp
is amber in both, and every shade in between is a pattern of whole dots: never a grey, a blur or a half-clear pixel.

## Install

```sh
pi-roam plugin install git:github.com/Adolanium/pi-roam-mothlight
```

Or, in Pi, open **Settings → Plugins → Add plugin** and paste this page's address. It needs Pi Roam 1.10 or newer.

There is nothing to set. Mothlight follows Pi's own appearance (Light, Dark or System), and is on for as long as the
plugin is: `pi-roam plugin off mothlight.dither` takes all of it away again.

<br>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="pictures/phases-night.webp">
    <img src="pictures/phases-day.webp" width="800" alt="The eight phases of the Moon, in dots.">
  </picture>
</p>

## You carry the lamp

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="pictures/phases-by-hand-night-still.webp">
    <source media="(prefers-reduced-motion: reduce)" srcset="pictures/phases-by-hand-day-still.webp">
    <source media="(prefers-color-scheme: dark)" srcset="pictures/phases-by-hand-night.webp">
    <img src="pictures/phases-by-hand-day.webp" width="800" alt="A new session. The pointer goes round the Moon under the composer, and the Moon goes through its phases.">
  </picture>
</p>

In a new session the composer is the lamp, and the Moon hangs under it. Take the light with your pointer: over the
Moon's face it is full, and the farther off you go, the thinner the crescent. The ground is the real one, from NASA's
maps, and its craters throw their shade away from you.

## It burns while Pi works

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="pictures/working-night-still.webp">
    <source media="(prefers-reduced-motion: reduce)" srcset="pictures/working-day-still.webp">
    <source media="(prefers-color-scheme: dark)" srcset="pictures/working-night.webp">
    <img src="pictures/working-day.webp" width="800" alt="A conversation. Pi is writing code, and dotted flames stand round the composer.">
  </picture>
</p>

A conversation is for reading, so it has no picture, only light. The composer glows when you are in it, leans towards
your pointer, and burns until the answer is done. Pi's working mark is a small Moon going through its phases. Then
everything rests: with nothing moving, not one frame is drawn.

## Day is the same print, the other way round

<p align="center">
  <img src="pictures/night-and-day.webp" width="800" alt="Home, its left half by night and its right half by day, coming apart into dots where they meet.">
</p>

| | Paper | Ink | Lamp |
| --- | --- | --- | --- |
| **Night** | `#0c0d12` | `#e9e5d9` | `#ffb13d` |
| **Day** | `#e9e5d9` | `#0c0d12` | `#f08c00` |

## Dither is light, and nothing else

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="pictures/dialog-night.webp">
    <img src="pictures/dialog-day.webp" width="800" alt="The search dialog in a halo of dots, with the page behind it showing through every fourth dot.">
  </picture>
</p>

It falls off an edge, spills round a dialog and lights the Moon. It never runs under words: whatever you read stands on
flat paper, at a contrast of 4.5:1 or more. A page behind a dialog shows through every fourth dot, and the option you
are on is printed the other way round.

## How it is made

- **One shader, one bit.** A 16×16 Bayer matrix decides each dot: ink, lamp or nothing. There is no opacity in between.
- **Whole pixels.** A dot is always a whole number of your screen's own pixels, so it stays crisp at any scaling or zoom.
- **A real Moon.** Its relief is from the laser altimeter of NASA's Lunar Reconnaissance Orbiter, its brightness from
  the camera beside it, and its light from wherever your pointer is.
- **Type on its own grid.** Titles, times and figures are in Departure Mono, at multiples of the 11 pixels it is drawn on.
- **Quiet when asked.** With reduced motion nothing moves by itself. Without WebGL 2 there is no Moon and no light, and
  the page is otherwise the same.

The files, the scripts that bake the pictures, and how to work on it are in the [plugin's own README](../README.md).
What changed is in the [changelog](../CHANGELOG.md).

## Credits

- **The Moon:** heights from LOLA and brightness from LROC, NASA's Lunar Reconnaissance Orbiter, the latter through the
  [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720) of NASA's Scientific Visualization Studio.
- **The font:** [Departure Mono](https://departuremono.com) by Helena Zhang, under the [SIL Open Font License](../fonts/OFL.txt).
- **Everything else:** [MIT](../LICENSE).
