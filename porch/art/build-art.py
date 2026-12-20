"""
build-art.py - turns the owner's paintings into web-ready art for the porch scene.

Run from anywhere:  python porch/art/build-art.py
Reads   millerton-porch/porch-art/*.png   (the source paintings, never changed)
Writes  porch/art/<name>-day.webp and <name>-night.webp

- Views (view-*-day.png, 1920x1080, flat pale-blue sky): the sky is keyed out (only
  the sky region connected to the top edge, so a pond that reflects the sky stays
  solid), edge pixels are un-mixed from the sky colour so bare branches keep no blue
  fringe.
- Porch (porch-*-day.png, 1920x1080, transparent): the bell is cut out into its own
  file (bell-day/night.webp, fixed box BELL_BOX) so the scene can swing it.
- Cut-outs are cropped to their content and resized to the size they are shown at (1x).
- Every piece also gets a night version made here (navy multiply, lower brightness).
  When painted night versions arrive as <name>-night.png in the source folder they are
  used instead of the generated one.

Needs Pillow, numpy, OpenCV.
"""
import os
import sys

import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
SRC = os.path.join(ROOT, 'millerton-porch', 'porch-art')
OUT = HERE
QUALITY = 82

VIEWS = ['winter', 'thaw', 'spring', 'summer', 'autumn', 'late-fall']
PORCHES = ['porch-snow']                 # porch-day (no snow) will plug in here
BELL_BOX = (1680, 45, 1812, 345)         # x0, y0, x1, y1 in stage pixels; scene.js uses the same box
# cut-outs: source name -> (output name, target width or None, target height or None)
CUTOUTS = {
    'yeti-resting': ('yeti-resting', 840, None),
    'blanket': ('blanket', 980, None),
    'cardinal-perched': ('cardinal-perched', None, 190),
    'coop': ('coop', 160, None),
    'shore': ('shore', 210, None),
}


def load(name):
    return np.asarray(Image.open(os.path.join(SRC, name + '.png')).convert('RGBA')).astype(np.float32)


def save(arr, name, quality=QUALITY):
    img = Image.fromarray(np.clip(arr + 0.5, 0, 255).astype(np.uint8), 'RGBA')
    path = os.path.join(OUT, name + '.webp')
    img.save(path, 'WEBP', quality=quality, method=6, alpha_quality=90)
    return path


def key_sky(rgba):
    """Make the flat sky transparent. Returns a new RGBA float array."""
    rgb = rgba[..., :3]
    h, w = rgb.shape[:2]
    sky = np.median(rgb[:4].reshape(-1, 3), axis=0)
    d = np.sqrt(((rgb - sky) ** 2).sum(-1))
    # sky region: pixels close to the sky colour, in patches that hold some exact sky
    # pixels (the open sky and the pockets between branches). A pond reflecting the sky
    # is never the exact flat colour, so it stays solid.
    near = (d < 30).astype(np.uint8)
    n, lab = cv2.connectedComponents(near, connectivity=4)
    upper = np.zeros_like(near, bool)
    upper[:h * 45 // 100] = True             # the pond is always lower than this
    seeds = np.unique(lab[(d < 12) & (near > 0) & upper])
    region = np.isin(lab, seeds[seeds > 0])
    # edge band: a few pixels around that region, where pixels are part sky, part land
    band = cv2.dilate(region.astype(np.uint8), np.ones((5, 5), np.uint8), iterations=1) > 0
    # tiny pockets of sky between leaves and twigs, a little away from the open sky
    close = cv2.dilate(region.astype(np.uint8), np.ones((31, 31), np.uint8), iterations=1) > 0
    band |= close & upper & (d < 60)
    # local land colour F for each edge pixel: the average of solid land nearby
    # (outside the band); thin twigs that sit wholly inside the band borrow from
    # wider and wider windows
    solid = (~band).astype(np.float32)
    land = np.median(rgb[~band].reshape(-1, 3), axis=0)
    F = np.tile(land, (h, w, 1)).astype(np.float32)
    have = np.zeros((h, w), bool)
    for k in (41, 15, 7):                    # wide first, narrow overrides
        wsum = cv2.blur(solid, (k, k))
        csum = cv2.blur(rgb * solid[..., None], (k, k))
        ok = wsum > 0.02
        F[ok] = csum[ok] / wsum[ok][:, None]
        have |= ok
    # alpha by projection onto the line sky -> land: c = a*F + (1-a)*S
    dF = np.sqrt(((F - sky) ** 2).sum(-1))
    a = np.clip((d - 4.0) / np.maximum(dF - 4.0, 30.0), 0, 1)
    alpha = np.ones((h, w), np.float32)
    alpha[band] = a[band]
    alpha[region & (d < 5)] = 0
    alpha[alpha > 0.97] = 1
    # un-mix the sky from edge pixels: F = (c - (1-a)*S) / a, fading to the local
    # land colour where the pixel is so faint that un-mixing is only noise
    safe = np.maximum(alpha, 0.05)[..., None]
    fg = np.clip((rgb - (1 - alpha[..., None]) * sky) / safe, 0, 255)
    t = np.clip((alpha - 0.1) / 0.4, 0, 1)[..., None]
    fg = np.where(band[..., None], fg * t + F * (1 - t), rgb)
    out = np.dstack([fg, alpha * 255])
    out[alpha <= 0] = 0
    return out


def make_night(rgba):
    """Moonlight: desaturate a little, multiply by navy, lift the shadows slightly."""
    rgb = rgba[..., :3] / 255.0
    lum = (rgb * np.array([0.3, 0.59, 0.11], np.float32)).sum(-1, keepdims=True)
    desat = rgb * 0.55 + lum * 0.45
    navy = np.array([0.34, 0.40, 0.60], np.float32)
    out = desat * navy
    out = np.power(out, 0.9) + np.array([0.012, 0.02, 0.05], np.float32)
    return np.dstack([np.clip(out, 0, 1) * 255, rgba[..., 3:4]])


def crop_resize(rgba, w=None, h=None):
    a = rgba[..., 3]
    ys, xs = np.where(a > 6)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    c = rgba[y0:y1, x0:x1]
    ch, cw = c.shape[:2]
    if w:
        size = (w, max(1, round(ch * w / cw)))
    else:
        size = (max(1, round(cw * h / ch)), h)
    # premultiply before resizing so edges do not pick up dark halos
    pm = c.copy()
    pm[..., :3] *= pm[..., 3:4] / 255.0
    small = cv2.resize(pm, size, interpolation=cv2.INTER_AREA)
    al = np.maximum(small[..., 3:4], 1e-3)
    small[..., :3] = np.where(small[..., 3:4] > 0, small[..., :3] * 255.0 / al, 0)
    return small, (int(x0), int(y0), int(cw), int(ch))


def night_for(src_name, day_arr, fn=None):
    """A painted night version wins over the generated one."""
    painted = os.path.join(SRC, src_name.replace('-day', '') + '-night.png')
    if os.path.exists(painted):
        arr = load(os.path.basename(painted)[:-4])
        return fn(arr) if fn else arr
    return make_night(day_arr)


def main():
    os.makedirs(OUT, exist_ok=True)
    written = []
    for v in VIEWS:
        name = 'view-' + v
        if not os.path.exists(os.path.join(SRC, name + '-day.png')):
            continue
        day = key_sky(load(name + '-day'))
        written.append(save(day, name + '-day'))
        written.append(save(night_for(name + '-day', day, key_sky), name + '-night', quality=78))
        print('view', v)
    x0, y0, x1, y1 = BELL_BOX
    for p in PORCHES:
        if not os.path.exists(os.path.join(SRC, p + '-day.png')):
            continue
        for tod in ('day', 'night'):
            if tod == 'day':
                arr = load(p + '-day')
            else:
                painted = os.path.join(SRC, p + '-night.png')
                arr = load(p + '-night') if os.path.exists(painted) else make_night(load(p + '-day'))
            bell = arr[y0:y1, x0:x1].copy()
            arr = arr.copy()
            arr[y0:y1, x0:x1] = 0            # the bell lives in its own file
            written.append(save(arr, p + '-' + tod))
            written.append(save(bell, 'bell-' + tod))
        print('porch', p)
    for src, (out, w, h) in CUTOUTS.items():
        if not os.path.exists(os.path.join(SRC, src + '.png')):
            continue
        day, box = crop_resize(load(src), w, h)
        written.append(save(day, out + '-day'))
        painted = os.path.join(SRC, src + '-night.png')
        night = crop_resize(load(src + '-night'), w, h)[0] if os.path.exists(painted) else make_night(day)
        written.append(save(night, out + '-night'))
        print('cut-out', src, 'source box', box, '->', day.shape[1], 'x', day.shape[0])
    total = sum(os.path.getsize(f) for f in written)
    print('%d files, %.2f MB' % (len(written), total / 1048576.0))


if __name__ == '__main__':
    sys.exit(main())
