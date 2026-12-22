"""
make-feeder.py — the bird feeder and the birds that visit it.

Reads the paintings in millerton-porch/porch-art/ (the feeder, the feeder with snow, and
one 2x2 sheet of four poses for each bird) and writes, beside this script:
  feeder-day/-night.webp, feeder-snow-day/-night.webp     the feeder, at the size shown
  bird-<key>-day/-night.webp                               a strip of four poses a bird

Every bird's four poses are put in the same box (FW x FH) with the point under its feet
at FOOT, facing left, at the size it is shown at; porch/js/art.js FEEDER holds the same
numbers. Poses: 0 alert, 1 head turned to us, 2 leaning down for a seed, 3 fluffed up.
Night versions are made the same way as every other painting (build-art.py make_night).

Run:  python porch/art/make-feeder.py            (prints what art.js needs)
"""
import importlib.util
import os
import sys

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('build_art', os.path.join(HERE, 'build-art.py'))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)

FEEDER_W = 190                 # the feeder across its two perches, stage pixels
FW, FH, FOOT = 190, 150, (80, 136)
# key -> (painting, length of the bird from beak to tail in stage pixels, common name)
# Lengths follow the real birds (a chickadee is 13 cm, a blue jay 27), drawn in a little
# at the large end so a jay still fits the perch.
BIRDS = {
    'chickadee':   ('black-capped-chickadee', 80),
    'titmouse':    ('tufted-titmouse', 88),
    # its first pose is painted clinging head-down, as nuthatches do on a trunk; on a
    # perch that reads wrong, so the settled pose stands in for it
    'nuthatch':    ('white-breasted-nuthatch', 84, [3, 1, 2, 3]),
    'downy':       ('downy-woodpecker', 92),
    'bluejay':     ('blue-jay', 132),
    'goldfinch':   ('american-goldfinch-summer', 78),
    'housefinch':  ('house-finch', 84),
    'redbellied':  ('red-bellied-woodpecker', 122),
    'grosbeak':    ('rose-breasted-grosbeak', 106),
    'whitethroat': ('white-throated-sparrow', 94),
    'bluebird':    ('eastern-bluebird', 98),
}


def poses(sheet):
    """The four birds of a 2x2 sheet, each cut out whole (a tail may cross the middle of
    the sheet), in reading order."""
    a = sheet[..., 3]
    solid = (a > 30).astype(np.uint8)
    fat = cv2.dilate(solid, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    n, lab, stats, cent = cv2.connectedComponentsWithStats(fat, connectivity=8)
    big = sorted(range(1, n), key=lambda i: -stats[i, cv2.CC_STAT_AREA])[:4]
    assert len(big) == 4, 'expected four birds, found %d' % len(big)
    h, w = a.shape
    order = sorted(big, key=lambda i: (cent[i][1] > h / 2, cent[i][0] > w / 2))
    out = []
    for i in order:
        m = (lab == i)
        ys, xs = np.where(m & (a > 10))
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        c = sheet[y0:y1, x0:x1].copy()
        c[~m[y0:y1, x0:x1]] = 0
        c[c[..., 3] < 10] = 0
        out.append(c)
    return out


def feet_x(c):
    """Where the bird stands: the middle of its legs, read a little above its toes."""
    a = c[..., 3] > 60
    h, w = a.shape
    xs = []
    for y in range(int(h * 0.90), int(h * 0.97)):
        row = np.where(a[y])[0]
        if not len(row):
            continue
        runs = np.split(row, np.where(np.diff(row) > 1)[0] + 1)
        thin = [r for r in runs if len(r) < w * 0.06]
        xs += [r.mean() for r in thin]
    return float(np.median(xs)) if xs else w * 0.4


def bird_strip(src, length, order=None):
    ps = poses(B.load(src))
    if order:
        ps = [ps[i] for i in order]
    k = length / ps[0].shape[1]
    frames = []
    for i, c in enumerate(ps):
        fx = feet_x(c) * k
        s = B.resize_pm(c, (max(1, round(c.shape[1] * k)), max(1, round(c.shape[0] * k))))
        f = np.zeros((FH, FW, 4), np.float32)
        x, y = round(FOOT[0] - fx), FOOT[1] - s.shape[0]
        if x < 0 or y < 0 or x + s.shape[1] > FW:
            print('    pose %d of %s does not fit the box: x %d..%d, top %d' % (i, src, x, x + s.shape[1], y))
        sx0, sy0 = max(0, -x), max(0, -y)
        part = s[sy0:, sx0:FW - max(0, x)]
        f[max(0, y):max(0, y) + part.shape[0], max(0, x):max(0, x) + part.shape[1]] = part
        frames.append(f)
    return np.concatenate(frames, axis=1)


def pair_out(arr, out, q=90, qn=84):
    B.save(arr, out + '-day', quality=q)
    B.save(B.make_night(arr), out + '-night', quality=qn)


def feeder():
    plain, snow = B.load('cedar-hopper-feeder'), B.load('cedar-hopper-feeder-snow')
    a = np.maximum(plain[..., 3], snow[..., 3])
    ys, xs = np.where(a > 10)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    k = FEEDER_W / (x1 - x0)
    size = (FEEDER_W, round((y1 - y0) * k))
    for arr, name in ((plain, 'feeder'), (snow, 'feeder-snow')):
        c = arr[y0:y1, x0:x1].copy()
        c[c[..., 3] < 10] = 0
        pair_out(B.resize_pm(c, size), name)
    # the two perches: the rods that stick out past the tray, read at the painting's ends
    pa = plain[y0:y1, x0:x1, 3] > 60
    left, right = np.where(pa[:, 12])[0], np.where(pa[:, -13])[0]
    print('feeder %dx%d  perch top: left y %.1f, right y %.1f' % (size[0], size[1], left.min() * k, right.min() * k))
    # how far each perch reaches in from its end before the tray begins (where it thickens)
    rod = right.max() - right.min() + 1
    col = pa.shape[1] - 13
    while col > 0 and (np.where(pa[:, col])[0].max() - np.where(pa[:, col])[0].min() + 1) < rod * 1.6:
        col -= 1
    print('  right perch runs x %.1f..%.1f' % (col * k, size[0]))
    col = 12
    while col < pa.shape[1] and (np.where(pa[:, col])[0].max() - np.where(pa[:, col])[0].min() + 1) < rod * 1.6:
        col += 1
    print('  left perch runs x 0..%.1f' % (col * k))


def main():
    only = set(sys.argv[1:])
    if not only or 'feeder' in only:
        feeder()
    for key, val in BIRDS.items():
        src, length, order = val[0], val[1], (val[2] if len(val) > 2 else None)
        if only and key not in only:
            continue
        if not os.path.exists(os.path.join(B.SRC, src + '.png')):
            print('bird', key, '- no painting yet (%s.png)' % src)
            continue
        pair_out(bird_strip(src, length, order), 'bird-' + key)
        print('bird', key, length)


if __name__ == '__main__':
    main()
