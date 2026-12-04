#!/usr/bin/env python3
"""Make the transparent logo (assets/logo.png) from a picture with a dark background.

    python3 tools/make_logo.py path/to/picture.png        # writes assets/logo.png

The shape of the badge is found from the picture itself (the biggest bright area, holes filled), so parts that stick out of the ring are kept
and bits of other pictures at the edge of the file are dropped. Then run tools/make_icons.py to build the in-app logos and the Android icons."""
import sys
from pathlib import Path
import numpy as np
import scipy.ndimage as ndi
from PIL import Image

R = Path(__file__).resolve().parent.parent
src = Path(sys.argv[1])
im = Image.open(src).convert('RGB')
A = np.asarray(im)
L = A.astype(int).max(axis=2)
h, w = L.shape
bright = L > 30
lab, n = ndi.label(ndi.binary_dilation(bright, iterations=3))                  # merge the parts of the badge, keep the biggest piece
sizes = ndi.sum(np.ones_like(lab), lab, range(1, n + 1))
main = (lab == (int(np.argmax(sizes)) + 1)) & bright
shape = ndi.binary_fill_holes(ndi.binary_closing(main, iterations=4))           # the whole badge, inside included
shape = ndi.binary_dilation(shape, iterations=2)                                # keeps the dark outline line of the badge
alpha = np.clip(ndi.gaussian_filter(shape.astype(float), 1.0) * 1.25 - 0.1, 0, 1)   # soft edge, no halo
ys, xs = np.where(alpha > 0.03)
x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
side = max(x1 - x0, y1 - y0) + 6
out = Image.new('RGBA', (side, side), (0, 0, 0, 0))
rgba = Image.fromarray(np.dstack([A, (alpha * 255).astype(np.uint8)]), 'RGBA').crop((x0, y0, x1, y1))
out.paste(rgba, ((side - rgba.width) // 2, (side - rgba.height) // 2))
out.save(R / 'assets' / 'logo.png', optimize=True)
print('assets/logo.png', out.size, 'from', im.size)
