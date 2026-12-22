"""
make-frozen.py: the "frozen" view, for a winter with no snow on the ground.

There is no painting of bare ground with an iced-over pond, so this makes one from the
late-fall painting: the grass, the trees and the hill stay exactly as painted and only
the water is frozen over. Day and night are made from the same mask so they still line
up when the two cross-fade.

    python porch/art/make-frozen.py

Writes view-frozen-day.webp and view-frozen-night.webp beside this file. If a real
painting of this view is ever made, put it in under those names and delete this script.
"""
import os
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
BOX = (380, 480, 1660, 712)          # the pond sits inside this (left, top, right, bottom)


def load(name):
    return Image.open(os.path.join(HERE, name)).convert('RGBA')


def water_mask(day):
    """1 where the painting shows water, 0 elsewhere, soft at the shore."""
    a = np.asarray(day).astype(np.int16)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.zeros(r.shape, np.uint8)
    x0, y0, x1, y1 = BOX
    # water is blue or a dark reflection; the bank, reeds and trunks are tan
    wet = ((b > r + 4) | ((r < 70) & (g < 90) & (b > r - 6)))[y0:y1, x0:x1]
    m[y0:y1, x0:x1] = wet * 255
    im = Image.fromarray(m, 'L')
    im = im.filter(ImageFilter.MedianFilter(5))
    im = im.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))      # close pinholes
    # keep only the pond itself: the one big piece
    seen = np.asarray(im) > 127
    keep = flood(seen, (590, 1000))
    # reflections of the far trees are brown, not blue, and leave holes: the pond is one
    # whole shape, so fill each column from its first water to its last
    found = keep.copy()
    cols = np.where(keep.any(axis=0))[0]
    top = np.full(keep.shape[1], keep.shape[0], np.int32)
    bot = np.zeros(keep.shape[1], np.int32)
    for x in cols:
        ys = np.where(keep[:, x])[0]
        top[x], bot[x] = ys[0], ys[-1]
    # a reflection that touches the far shore hides where the water starts in its column:
    # take the far shore from the columns beside it (it is a gentle curve)
    R = 70
    a3 = np.asarray(day).astype(np.int16)
    lum = a3[..., :3].mean(axis=2)
    land = (a3[..., 0] > a3[..., 2] + 45) & (a3[..., 0] > 125)
    line = np.array([top[max(cols[0], x - R):min(cols[-1], x + R) + 1].min() for x in cols], np.float32)
    k = np.ones(41, np.float32) / 41
    line = np.convolve(np.pad(line, 20, mode='edge'), k, mode='valid')
    for i, x in enumerate(cols):
        t = int(min(line[i], top[x]))
        n = 0
        while n < 11 and t > 0 and lum[t - 1, x] < 96 and a3[t - 1, x, 2] >= a3[t - 1, x, 0] - 8:   # the shaded water under the bank
            t -= 1; n += 1
        keep[t:bot[x] + 1, x] = True
    # ...but never the bank, the reeds or the trunks: those are warm and bright
    keep &= ~(land & ~found)
    im2 = Image.fromarray((keep * 255).astype(np.uint8), 'L').filter(ImageFilter.MedianFilter(7))
    keep = flood(np.asarray(im2) > 127, (590, 1000))
    hard = Image.fromarray((keep * 255).astype(np.uint8), 'L')
    m = np.asarray(hard.filter(ImageFilter.GaussianBlur(1.6))).astype(np.float32) / 255.0
    # at the two ends the water is only glimpsed through the brush: let the ice fade out there
    wide = np.asarray(hard.filter(ImageFilter.GaussianBlur(14))).astype(np.float32) / 255.0
    xs = np.arange(m.shape[1], dtype=np.float32)[None, :]
    ends = np.clip(1 - (xs - 430) / 110, 0, 1) + np.clip((xs - 1540) / 90, 0, 1)
    return m * (1 - ends) + np.minimum(m, wide * wide) * ends


def flood(mask, start):
    """The connected piece of mask that holds start (row, col)."""
    out = np.zeros(mask.shape, bool)
    stack = [start]
    while stack:
        y, x = stack.pop()
        if y < 0 or x < 0 or y >= mask.shape[0] or x >= mask.shape[1] or out[y, x] or not mask[y, x]:
            continue
        out[y, x] = True
        stack.extend(((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)))
    return out


def sheets(shape, seed):
    """Where the ice is white and where it is thin and glassy: broad, flat patches."""
    rng = np.random.default_rng(seed)
    n = rng.random((shape[0] // 6 + 2, shape[1] // 28 + 2)).astype(np.float32)
    im = Image.fromarray((n * 255).astype(np.uint8), 'L').resize((shape[1], shape[0]), Image.BICUBIC)
    im = im.filter(ImageFilter.GaussianBlur(7))
    v = np.asarray(im).astype(np.float32) / 255.0
    v = (v - v.min()) / (v.max() - v.min())
    return 0.62 + 0.38 * np.clip((v - 0.25) / 0.5, 0, 1)   # white all over, a little thinner in places


def grain(shape, seed, amount):
    rng = np.random.default_rng(seed)
    n = rng.normal(0, 1, shape).astype(np.float32)
    im = Image.fromarray(np.clip(n * 40 + 128, 0, 255).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(1.2))
    return (np.asarray(im).astype(np.float32) - 128) / 40 * amount


def cracks(shape, mask, seed):
    """A few long hairline cracks and wind-swept streaks, as on any pond ice."""
    from PIL import ImageDraw
    rng = np.random.default_rng(seed)
    im = Image.new('L', (shape[1], shape[0]), 0)
    d = ImageDraw.Draw(im)
    x0, y0, x1, y1 = BOX
    for _ in range(9):
        x, y = rng.uniform(x0 + 120, x1 - 120), rng.uniform(y0 + 50, y1 - 30)
        ang = rng.uniform(-0.22, 0.22)                    # nearly level: the pond is seen from the side
        pts = [(x, y)]
        for _ in range(int(rng.integers(5, 10))):
            x += np.cos(ang) * rng.uniform(25, 60) * (1 if rng.random() < 0.5 else -1)
            y += np.sin(ang) * rng.uniform(4, 10) + rng.uniform(-2, 2)
            ang += rng.uniform(-0.12, 0.12)
            pts.append((x, y))
        d.line(pts, fill=int(rng.uniform(110, 200)), width=1)
    im = im.filter(ImageFilter.GaussianBlur(0.7))
    return np.asarray(im).astype(np.float32) / 255.0 * mask


def freeze(img, mask, white, seed):
    """white: the colour of the ice in this light."""
    a = np.asarray(img).astype(np.float32)
    rgb = a[..., :3]
    soft = np.asarray(img.convert('RGB').filter(ImageFilter.GaussianBlur(2.2))).astype(np.float32)
    grey = soft.mean(axis=2, keepdims=True)
    under = soft * 0.5 + grey * 0.5                      # what shows through: the far trees, dulled
    w = np.array(white, np.float32)[None, None, :]
    s = sheets(mask.shape, seed)[..., None]              # 0.62 .. 1: thinner ice lets more through
    frost = 0.50 + 0.16 * (s - 0.62) / 0.38              # how white: 0.50 .. 0.66
    # whiter in a band along the shore, where pond ice is thickest and scuffed
    hard = Image.fromarray((mask * 255).astype(np.uint8), 'L')
    inner = np.asarray(hard.filter(ImageFilter.MinFilter(15)).filter(ImageFilter.GaussianBlur(6))).astype(np.float32) / 255.0
    rim = np.clip(mask - inner, 0, 1)[..., None]
    frost = np.clip(frost + 0.26 * rim, 0, 0.9)
    ice = under * (1 - frost) + w * frost
    ice += grain(mask.shape, seed + 1, 2.5)[..., None]
    c = cracks(mask.shape, mask, seed + 2)[..., None]
    ice = ice * (1 - 0.55 * c) + (w * 1.06) * (0.55 * c)
    m = mask[..., None]
    out = a.copy()
    out[..., :3] = np.clip(rgb * (1 - m) + ice * m, 0, 255)
    return Image.fromarray(out.astype(np.uint8), 'RGBA')

def main():
    day, night = load('view-late-fall-day.webp'), load('view-late-fall-night.webp')
    mask = water_mask(day)
    print('pond: %.1f%% of the picture' % (mask.mean() * 100))
    freeze(day, mask, (214, 224, 233), 7).save(os.path.join(HERE, 'view-frozen-day.webp'), quality=88, method=6)
    freeze(night, mask, (78, 94, 134), 7).save(os.path.join(HERE, 'view-frozen-night.webp'), quality=88, method=6)
    print('wrote view-frozen-day.webp and view-frozen-night.webp')


if __name__ == '__main__':
    main()
