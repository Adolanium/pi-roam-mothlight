"""Bakes the Moon's near side, as the Earth sees it, into dither/moon.webp.

    python art/moon.py <folder>

Needs numpy, scipy and Pillow, and two of NASA's maps (public domain) in <folder>:
  ldem_16.img   heights, Lunar Reconnaissance Orbiter's laser altimeter, 16 pixels a degree
                pds-geosciences.wustl.edu/lro/lro-l-lola-3-rdr-v1/lrolol_1xxx/data/lola_gdr/cylindrical/img/
  albedo.jpg    brightness, the orbiter's camera, 4096 x 2048: "CGI Moon Kit", svs.gsfc.nasa.gov/4720

Three grey pictures side by side: how far the ground leans right from the ball's own curve, how far it leans up, and how
much light it gives back. The leans are kept as signed square roots, finest where the ground is flattest. The page
lights this map from wherever the lamp is and dithers it, dot by dot (shader.ts); no light or shade is in it.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

SIZE = 1024
RADIUS = 1737.4e3
RELIEF = 4.4  # times the true height: on a ball this small the true one would not show
LEAN = 0.6  # the most the map can say
DISC = 0.984  # of each picture's width, so that none bleeds into the next. shader.ts knows this and LEAN
QUALITY = 72  # the dither hides what this loses

here = Path(sys.argv[1])
root = Path(__file__).resolve().parent.parent

v, u = np.mgrid[0:SIZE, 0:SIZE]
x, y = ((u + 0.5) / SIZE * 2 - 1) / DISC, (1 - (v + 0.5) / SIZE * 2) / DISC
on = x * x + y * y < 1
# Past the limb the ground at the limb goes on, so that no edge bleeds in when the map is shrunk.
r = np.maximum(np.hypot(x, y) / 0.9995, 1)
x, y = x / r, y / r
z = np.sqrt(np.clip(1 - x * x - y * y, 0, 1))
lat, lon = np.arcsin(y), np.arctan2(x, z)

heights = np.fromfile(here / "ldem_16.img", "<i2").reshape(2880, 5760).astype(np.float32) * 0.5
heights = gaussian_filter(heights, 1833 / SIZE * 0.32, mode=("nearest", "wrap"))
step = np.pi / 2880 * RADIUS
rows = np.radians(90 - (np.arange(2880) + 0.5) / 16)
to_north = -np.gradient(heights, axis=0) / step
to_east = np.gradient(heights, axis=1) / (step * np.maximum(np.cos(rows), 0.05))[:, None]
at = [(90 - np.degrees(lat)) * 16 - 0.5, (np.degrees(lon) % 360) * 16 - 0.5]
# Seen edge on, ground this steep would hide itself; the map can't, so there the relief lies down.
flat = RELIEF * np.clip(z / 0.5, 0, 1) ** 0.7
north = map_coordinates(to_north, at, order=1, mode="nearest") * flat
east = map_coordinates(to_east, at, order=1, mode="grid-wrap") * flat

normal = np.stack(
    [
        x - east * np.cos(lon) + north * np.sin(lat) * np.sin(lon),
        y - north * np.cos(lat),
        z + east * np.sin(lon) + north * np.sin(lat) * np.cos(lon),
    ]
)
normal /= np.linalg.norm(normal, axis=0)


def lean(d):
    return np.sign(d) * np.sqrt(np.clip(np.abs(d) / LEAN, 0, 1)) * 0.5 + 0.5


tone = np.asarray(Image.open(here / "albedo.jpg").convert("L"), np.float32) / 255
h, w = tone.shape
tone = gaussian_filter(tone, w / np.pi / SIZE * 0.4, mode=("nearest", "wrap"))
tone = map_coordinates(
    tone, [(90 - np.degrees(lat)) / 180 * h - 0.5, (np.degrees(lon) + 180) / 360 * w - 0.5], order=1, mode="grid-wrap"
)
low, high = np.percentile(tone[on], (0.5, 99.7))
tone = np.clip((tone - low) / (high - low), 0, 1)

picture = np.concatenate([lean(normal[0] - x), lean(normal[1] - y), tone], 1)
out = root / "dither" / "moon.webp"
Image.fromarray(np.round(picture * 255).astype(np.uint8)).convert("RGB").save(out, quality=QUALITY, method=6)
print(out, out.stat().st_size, "bytes")
