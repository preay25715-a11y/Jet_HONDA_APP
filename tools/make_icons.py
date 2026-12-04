#!/usr/bin/env python3
"""Build every size of the logo from assets/logo.png: the in-app logos (assets/logo_small.b64, assets/logo_big.b64 — WebP) and the Android launcher icons
(android/app/src/main/res/mipmap-*/ic_launcher.png and ic_launcher_fg.png; the adaptive icon's background colour is res/values/colors.xml ic_bg).
Never scales the picture up. Run python3 build.py afterwards."""
import base64
import io
from pathlib import Path
from PIL import Image

R = Path(__file__).resolve().parent.parent
logo = Image.open(R / 'assets' / 'logo.png').convert('RGBA')
fit = lambda px: logo.resize((px, px), Image.LANCZOS)


def b64webp(px, name):
    b = io.BytesIO()
    fit(min(px, logo.width)).save(b, 'WEBP', quality=92, method=6, alpha_quality=100)
    (R / 'assets' / name).write_text(base64.b64encode(b.getvalue()).decode())
    print(name, min(px, logo.width), 'px', len(b.getvalue()), 'bytes')


b64webp(144, 'logo_small.b64')
b64webp(logo.width, 'logo_big.b64')
res = R / 'android' / 'app' / 'src' / 'main' / 'res'
for d, legacy, adaptive in (('mdpi', 48, 108), ('hdpi', 72, 162), ('xhdpi', 96, 216), ('xxhdpi', 144, 324), ('xxxhdpi', 192, 432)):
    t = Image.new('RGBA', (legacy, legacy), (0, 0, 0, 0)); s = round(legacy * 0.98)               # old-style icon: the round badge fills it
    t.paste(fit(s), ((legacy - s) // 2,) * 2, fit(s)); t.save(res / f'mipmap-{d}' / 'ic_launcher.png', optimize=True)
    f = Image.new('RGBA', (adaptive, adaptive), (0, 0, 0, 0)); s = round(adaptive * 0.66)         # adaptive icon: the badge stays inside the 72 dp that is always shown
    f.paste(fit(s), ((adaptive - s) // 2,) * 2, fit(s)); f.save(res / f'mipmap-{d}' / 'ic_launcher_fg.png', optimize=True)
    print(d, legacy, adaptive)
