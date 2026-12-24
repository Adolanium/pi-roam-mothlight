"""Bakes the theme's small dither pieces into dither/tiles/, and dither/tiles.css, which names them for theme.css.

    python art/tiles.py

Every piece is one bit deep: a dot is there or it isn't, decided by an 8x8 Bayer matrix, never by opacity. Masks take
their colour from the rule that uses them; the nine-slice halos carry theirs, one per scheme (border-image can't be
masked). Sizes are in dots; theme.css multiplies them by --dot, one whole device pixel or more.
"""
import re
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent


def bayer(n=8):
    m = np.array([[0]])
    while len(m) < n:
        m = np.block([[4 * m, 4 * m + 2], [4 * m + 3, 4 * m + 1]])
    return (m + 0.5) / m.size


B = bayer()


def threshold(h, w):
    return np.tile(B, (h // 8 + 1, w // 8 + 1))[:h, :w]


def mask(on):
    """A one-bit alpha mask."""
    im = Image.fromarray(np.where(on, 1, 0).astype(np.uint8), "P")
    im.putpalette([0, 0, 0, 0, 0, 0])
    return im, dict(transparency=bytes([0, 255]), bits=1)


def inks(index, colours):
    """An indexed picture: 0 is clear, 1.. the colours given."""
    im = Image.fromarray(index.astype(np.uint8), "P")
    flat = [0, 0, 0]
    for c in colours:
        flat += [int(c[i : i + 2], 16) for i in (1, 3, 5)]
    im.putpalette(flat)
    return im, dict(transparency=bytes([0] + [255] * len(colours)), bits=2)


out = {}

# ---- ramps: light falling off an edge, dense at the edge -------------------------------------------------------------
DOTS = {"s": 16, "m": 32, "l": 64}


def fade(size):
    return (1 - (np.arange(DOTS[size]) + 0.5) / DOTS[size]) ** 1.7 * 0.94


for size in ("s", "m"):
    out[f"fade-down-{size}"] = mask(fade(size)[:, None] > threshold(DOTS[size], 8))
    out[f"fade-right-{size}"] = mask(fade(size)[None, :] > threshold(8, DOTS[size]))
for size in ("s", "m", "l"):
    out[f"fade-left-{size}"] = mask((fade(size)[None, :] > threshold(8, DOTS[size]))[:, ::-1])
out["fade-up-m"] = mask((fade("m")[:, None] > threshold(DOTS["m"], 8))[::-1])

# ---- flat tones, for dissolving a thing in -----------------------------------------------------------------------------
for tone in (12, 25, 50, 75):
    out[f"tone-{tone}"] = mask(B < tone / 100)


# ---- halos: nine slices around a box, its line included -------------------------------------------------------------
def halo(reach, strength, colours):
    """`reach`: how far the light gets on every side, in dots. A slice is that plus the one-dot line."""
    n = reach + 1 + 8 + 1 + reach
    y, x = np.mgrid[0:n, 0:n] + 0.5
    d = np.hypot(*(np.maximum(np.maximum(reach - v, v - (n - reach)), 0) / reach for v in (x, y)))
    # A sheet casts more down than up.
    light = strength * np.clip(1 - d, 0, 1) ** 1.7 * np.clip((y - reach * 0.2) / (reach * 1.6), 0, 1)
    index = np.where((d > 0) & (light > threshold(n, n)), 1, 0)
    near, far = reach, n - reach - 1
    row, column = np.mgrid[0:n, 0:n]
    inside = lambda v: (v > near) & (v < far)  # noqa: E731
    index[np.isin(row, (near, far)) & inside(column) | np.isin(column, (near, far)) & inside(row)] = 2
    return inks(index, colours)


# the palette's own values, read from theme.css so the two never drift apart
css = (ROOT / "theme.css").read_text(encoding="utf8")


def ink(scheme, name):
    found = re.search(rf"--{scheme}-{name}:\s*(#[0-9a-f]{{6}})", css)
    if not found:
        raise SystemExit(f"theme.css names no --{scheme}-{name}")
    return found.group(1)


for scheme in ("night", "day"):
    colours = [ink(scheme, "haze"), ink(scheme, "edge")]
    # Ink on light paper weighs more than light on dark.
    out[f"{scheme}-halo"] = halo(8, 0.5 if scheme == "night" else 0.4, colours)
    out[f"{scheme}-aura"] = halo(32, 0.46 if scheme == "night" else 0.34, colours)

# ---- the working mark: the Moon through its phases, eight of them, the crescent first ---------------------------------

def phase(turn, n=14):
    """The Moon `turn` of the way round from new; its night keeps every fourth dot."""
    y, x = (np.mgrid[0:n, 0:n] + 0.5 - n / 2) / (n / 2)
    limb = np.sqrt(np.clip(1 - y * y, 0, 1))
    ball = np.hypot(x, y) < 1.02
    edge = np.cos(2 * np.pi * turn) * limb
    lit = (x > edge if turn <= 0.5 else x < -edge) & (turn > 0)
    sea = np.hypot((x + 0.28) / 0.42, (y + 0.3) / 0.36) < 1
    sea |= np.hypot((x - 0.36) / 0.26, (y + 0.08) / 0.3) < 1
    row, column = np.mgrid[0:n, 0:n]
    light = np.where(sea, (row + column) % 2 == 0, True)
    night = (row % 2 == 0) & (column % 2 == 0)
    return np.pad(ball & np.where(lit, light, night), 1)


out["mark"] = mask(np.concatenate([phase(k / 8) for k in (1, 2, 3, 4, 5, 6, 7, 0)], 1))

pieces = ROOT / "dither" / "tiles"
pieces.mkdir(parents=True, exist_ok=True)
for old in pieces.glob("*.png"):
    old.unlink()
for name, (im, how) in out.items():
    im.save(pieces / f"{name}.png", "PNG", optimize=True, **how)
# Files, not data URIs: Pi Roam's build takes a plugin's pictures only from the plugin's own folder.
lines = "\n".join(f'\t--{name}: url("./tiles/{name}.png");' for name in out)
(ROOT / "dither" / "tiles.css").write_text(
    "/* Baked by art/tiles.py; change it there. One-bit Bayer pieces: ramps, tones, halos and the working Moon. */\n"
    f":root {{\n{lines}\n}}\n",
    encoding="utf8",
    newline="\n",
)
print(pieces, len(out), "pieces,", sum(p.stat().st_size for p in pieces.glob("*.png")), "bytes")
