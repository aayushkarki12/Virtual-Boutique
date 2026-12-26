"""Draws the boutique's surfaces (walnut, marble, linen) as seamless images in public/boutique.
Only needed if you want to change them: python3 scripts/textures.py  (needs numpy and Pillow)"""
from pathlib import Path
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / 'public' / 'boutique'
rng = np.random.default_rng(7)

def noise(h, w, fy, fx, power=1.0):
    """Seamless noise in -1..1. fy, fx: roughly how many features fit down and across."""
    y = np.fft.fftfreq(h)[:, None] * h / fy
    x = np.fft.fftfreq(w)[None, :] * w / fx
    r = np.sqrt(x * x + y * y)
    out = np.fft.ifft2(np.fft.fft2(rng.standard_normal((h, w))) * np.exp(-r ** 2 / 2) / (1 + r) ** power).real
    out -= out.mean()
    return np.clip(out / (2.6 * out.std()), -1, 1)

def ramp(t, stops):
    t = np.clip(t, 0, 1)
    at = [s[0] for s in stops]
    cols = np.array([[int(s[1][i:i + 2], 16) for i in (0, 2, 4)] for s in stops], float)
    return np.stack([np.interp(t, at, cols[:, c]) for c in range(3)], -1)

def save(name, rgb, q=86):
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(OUT / f'{name}.webp', quality=q, method=6)

def walnut(n=1024):
    x = np.arange(n)[None, :] / n
    bend = noise(n, n, 1, 2) * 0.045 + noise(n, n, 2, 5) * 0.004       # slow drift of the grain
    rings = 0.5 + 0.5 * np.sin((x + bend) * 2 * np.pi * 9)
    fine = noise(n, n, 5, 240, 0.4)                                      # long thin fibres
    pores = np.clip(noise(n, n, 22, 420, 0.2) - 0.42, 0, 1)
    tone = 0.46 + (rings - 0.5) * 0.17 + noise(n, n, 1, 7) * 0.17 + fine * 0.15
    rgb = ramp(tone, [(0, '2a1910'), (0.35, '472c1c'), (0.62, '63402a'), (1, '855a3c')])
    save('walnut', rgb * (1 - pores * 0.9)[..., None])
    save('walnut-bump', np.repeat((150 + fine * 40 - pores * 190)[..., None], 3, -1), 80)

def marble(n=1536):
    def slab(m):
        warp = noise(m, m, 2, 2)
        cloud = noise(m, m, 3, 3, 1.4)
        a = np.abs(noise(m, m, 1.2, 3.4, 1.2) + warp * 0.35 + noise(m, m, 30, 30) * 0.03)
        b = np.abs(noise(m, m, 5, 7, 1.1) + warp * 0.25 + noise(m, m, 40, 40) * 0.05)
        fade = np.clip(noise(m, m, 3, 3) + 0.45, 0, 1)
        rgb = ramp(0.6 + cloud * 0.38, [(0, 'ddd2c1'), (0.5, 'ebe3d6'), (1, 'f6f1e8')])
        broken = np.clip(noise(m, m, 6, 6) + 0.35, 0, 1)
        veins = np.exp(-(a / 0.014) ** 2) * fade * broken * 0.42 + np.exp(-(a / 0.1) ** 2) * 0.12 + np.exp(-(b / 0.01) ** 2) * fade * broken * 0.14
        return rgb * (1 - veins)[..., None] + np.array([150, 116, 78]) * veins[..., None]
    h = n // 2
    tile = np.zeros((n, n, 3))
    for i, (y, x) in enumerate([(0, 0), (0, h), (h, 0), (h, h)]):
        s = slab(h)
        tile[y:y + h, x:x + h] = np.rot90(s, i) * (1.0 if i in (0, 3) else 0.955)
    for k in (0, h):                                                     # fine joints
        for d, a in ((-1, .72), (0, .55), (1, .72)):
            tile[(k + d) % n, :] *= a
            tile[:, (k + d) % n] *= a
    save('marble', tile, 84)

def linen(n=512):
    weave = noise(n, n, 6, 200, 0.3) * 0.5 + noise(n, n, 200, 6, 0.3) * 0.5
    save('linen', np.array([232, 221, 203]) + (weave * 13 + noise(n, n, 3, 3) * 5)[..., None])
    save('linen-bump', np.repeat((128 + weave * 80)[..., None], 3, -1), 80)

OUT.mkdir(parents=True, exist_ok=True)
walnut(); marble(); linen()
