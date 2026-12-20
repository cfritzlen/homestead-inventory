"""
build-art.py - turns the owner's paintings into web-ready art for the porch scene.

Run from anywhere:  python porch/art/build-art.py   [output names to rebuild only those]
Reads   millerton-porch/porch-art/*.png   (the source paintings, never changed)
Writes  porch/art/<name>-day.webp and <name>-night.webp

- Views (view-*-day.png, 1920x1080, flat pale-blue sky): the sky is keyed out (only
  the sky region connected to the top edge, so a pond that reflects the sky stays
  solid), edge pixels are un-mixed from the sky colour so bare branches keep no blue
  fringe.
  The painted night views (view-*-night.png, dark flat sky) reuse the day view's sky
  mask and are un-mixed from their own sky colour (see key_sky).
- Porches (porch-day/-night.png dry, porch-snow-day/-night.png snowy; 1920x1080,
  transparent, the night ones painted with the lantern lit): the bell is cut out into
  its own file (bell-day/night.webp and bell-snow-day/night.webp, fixed box BELL_BOX) so
  the scene can swing it.
- Branches (branch-*.png) are cut to BRANCH_BOX; clouds (clouds-1..3.png) get a fair,
  a grey and two night looks, all made here.
- Cut-outs are cropped to their content and resized to the size they are shown at (1x).
- Every piece also gets a night version made here (navy multiply, lower brightness).
  When painted night versions arrive as <name>-night.png in the source folder they are
  used instead of the generated one.
Group names for a partial build: views, porches, branches, clouds.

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
# porch source -> bell output. Both porches are painted to the same outline (the bell,
# lantern and letterbox sit in the same place); the snowy one has snow on the bell too.
PORCHES = {'porch-snow': 'bell-snow', 'porch': 'bell'}
BELL_BOX = (1680, 45, 1812, 345)         # x0, y0, x1, y1 in stage pixels; scene.js uses the same box
# Branches reaching in from the top right, between the view and the porch (full-screen
# paintings, cropped here to their content; art.js BRANCHES holds the same boxes).
BRANCHES = ['winter', 'bare', 'spring', 'summer', 'autumn']
BRANCH_BOX = (1250, 0, 1920, 330)        # every branch lies inside this box
# Painted clouds: stored at CLOUD_W wide. Three looks each: -day (white, fair weather),
# -grey-day (overcast), and a night version of each (dark, made here: no CSS filters).
CLOUDS = ['clouds-1', 'clouds-2', 'clouds-3']
CLOUD_W = 720
# cut-outs: source name -> (output name, target width or None, target height or None)
CUTOUTS = {
    'blanket': ('blanket', 980, None),
    'coop': ('coop', 160, None),
    'shore': ('shore', 210, None),
    'envelope': ('envelope', 54, None),
}


def load(name):
    return np.asarray(Image.open(os.path.join(SRC, name + '.png')).convert('RGBA')).astype(np.float32)


def save(arr, name, quality=QUALITY):
    img = Image.fromarray(np.clip(arr + 0.5, 0, 255).astype(np.uint8), 'RGBA')
    path = os.path.join(OUT, name + '.webp')
    img.save(path, 'WEBP', quality=quality, method=6, alpha_quality=90)
    return path


def key_sky(rgba, mask=None):
    """Make the flat sky transparent. Returns (new RGBA float array, mask).
    mask = (alpha, band) of another painting of the same view (the day one): the painted
    night views have a dark sky that is too close to dark trees to key on its own, so they
    reuse the day's alpha (day and night are painted to the same outline, checked by
    main()) and only the un-mixing is done with the night sky colour."""
    rgb = rgba[..., :3]
    h, w = rgb.shape[:2]
    sky = np.median(rgb[:4].reshape(-1, 3), axis=0)
    d = np.sqrt(((rgb - sky) ** 2).sum(-1))
    if mask is not None:
        alpha, band = mask
        return unmix(rgb, alpha, band, sky), mask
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
    return unmix(rgb, alpha, band, sky), (alpha, band)


def unmix(rgb, alpha, band, sky):
    """Un-mix the sky from edge pixels: F = (c - (1-a)*S) / a, fading to the local land
    colour where the pixel is so faint that un-mixing is only noise."""
    h, w = rgb.shape[:2]
    solid = (~band).astype(np.float32)
    land = np.median(rgb[~band].reshape(-1, 3), axis=0)
    F = np.tile(land, (h, w, 1)).astype(np.float32)
    for k in (41, 15, 7):                    # wide first, narrow overrides
        wsum = cv2.blur(solid, (k, k))
        csum = cv2.blur(rgb * solid[..., None], (k, k))
        ok = wsum > 0.02
        F[ok] = csum[ok] / wsum[ok][:, None]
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


def cloud_look(rgba, mul, grey):
    """A cloud recoloured: grey = how far toward its own grey, mul = RGB multiplier."""
    rgb = rgba[..., :3]
    lum = (rgb * np.array([0.3, 0.59, 0.11], np.float32)).sum(-1, keepdims=True)
    out = (rgb * (1 - grey) + lum * grey) * np.array(mul, np.float32)
    return np.dstack([np.clip(out, 0, 255), rgba[..., 3:4]])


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


def resize_pm(rgba, size):
    """Premultiplied resize (no dark halos at the edges). size = (w, h)."""
    pm = rgba.copy()
    pm[..., :3] *= pm[..., 3:4] / 255.0
    interp = cv2.INTER_AREA if size[0] < rgba.shape[1] else cv2.INTER_CUBIC
    small = np.clip(cv2.resize(pm, size, interpolation=interp), 0, 255)
    al = np.maximum(small[..., 3:4], 1e-3)
    small[..., :3] = np.where(small[..., 3:4] > 0, np.minimum(small[..., :3] * 255.0 / al, 255), 0)
    return small


def shift(rgba, dx, dy):
    """Move the picture inside its own box by whole pixels (what falls out is lost)."""
    if not dx and not dy:
        return rgba
    out = np.zeros_like(rgba)
    h, w = rgba.shape[:2]
    sx0, sx1 = max(0, -dx), min(w, w - dx)
    sy0, sy1 = max(0, -dy), min(h, h - dy)
    out[sy0 + dy:sy1 + dy, sx0 + dx:sx1 + dx] = rgba[sy0:sy1, sx0:sx1]
    return out


def box_resize(rgba, box, size):
    """Crop a fixed box (x0, y0, x1, y1; may be fractional) and resize it to size."""
    x0, y0, x1, y1 = box
    ix0, iy0, ix1, iy1 = int(np.floor(x0)), int(np.floor(y0)), int(np.ceil(x1)), int(np.ceil(y1))
    c = rgba[iy0:iy1, ix0:ix1]
    # sub-pixel part of the box: scale the integer crop so the box lands on the output
    sx, sy = size[0] / (x1 - x0), size[1] / (y1 - y0)
    big = resize_pm(c, (max(1, round(c.shape[1] * sx)), max(1, round(c.shape[0] * sy))))
    ox, oy = round((x0 - ix0) * sx), round((y0 - iy0) * sy)
    out = np.zeros((size[1], size[0], 4), np.float32)
    part = big[oy:oy + size[1], ox:ox + size[0]]
    out[:part.shape[0], :part.shape[1]] = part
    return out


# ---------- Yeti's poses and the flip-book strips ----------
# Every entry of STRIPS is mirrored in porch/js/art.js (STRIPS there): the frame count n,
# the stored frame box fw x fh (stage pixels before the display scale) and where the box
# sits. main() checks art.js against this table.
#
# Lying Yeti: all lying paintings (1536x1024) share yeti-resting's framing, so they are
# cut from the same box and shown in the same 840x553 box (#yeti). The lying strips are
# the same framing at half size (768x512 a frame).
LIE_BOX = (10, 10, 1521, 1005)
LIE_SIZE = (840, 553)
LYING = {   # source -> (output, shift dx, dy in source pixels)
    'yeti-resting': ('yeti-resting', 0, 0),
    'yeti-blink': ('yeti-blink', 0, 0),
    'yeti-alert': ('yeti-alert', 0, 0),
    'yeti-watching': ('yeti-watching', 0, 0),
    'yeti-asleep': ('yeti-asleep', 0, 0),
    'yeti-asleep-side': ('yeti-asleep-side', 0, 40),   # painted a little high: settle him on the blanket
}
# painted already lit by the lantern: one image, no generated night tint, used only at night
SOLO = {'yeti-asleep-night': ('yeti-asleep-lit', LIE_BOX, LIE_SIZE)}

# Standing and sitting Yeti (680x500 frames, ground line y 454). Shown at 1.55x so he is
# the same dog as the lying one: frame 0 of the get-up strip (lying) laid over
# yeti-resting matches at scale 1.55, frame top-left (-116, -193) in the #yeti box
# (found by alpha overlap, IoU 0.99). Kept at the painted size (no upscaling in the file).
STAND = {'s': 1.55, 'x': -116, 'y': -193, 'ground': 454}
# Far-off Yeti on the lawn (136x100 frames)
FAR = {'s': 0.42}       # shown at this scale by art.js (kept at the painted size)
# The cardinal. Stills (1254x1254, facing left) are shown whole at scale 0.15485 (the old
# 190 px tall perched cut); his feet are at (417.4, 974.2) in the painting. Strips are
# aligned to the perched painting: land frame 3 matches it at 2.36x (perched px per strip
# px), the hop strip at 1.72x, the fly strips at 2.85x (head size).
BIRD_S = 0.15485
BIRD_FOOT = (417.4, 974.2)

# name -> dict(src, n, fw (source frame width), size (stored frame w, h) or None = as
# painted, shifts [(dx, dy) per frame, source px], kind)
STRIPS = {
    'yeti-ears-strip': dict(n=3, fw=768, lie=True),
    'yeti-headturn-strip': dict(n=4, fw=768, lie=True),
    'yeti-tail-strip': dict(n=4, fw=768, lie=True),
    'yeti-getup-strip': dict(n=6, fw=680),
    'yeti-walk-strip': dict(n=8, fw=680, quality=74),
    'yeti-sit-strip': dict(n=4, fw=680),
    'yeti-stretch-strip': dict(n=4, fw=800),
    # frames 4 and 5 are painted 36 px low; lift them onto the same ground line
    'yeti-shake-strip': dict(n=5, fw=680, shifts=[(0, 0), (0, 0), (0, 0), (0, -36), (0, -36)]),
    'yeti-far-walk-strip': dict(n=4, fw=136, quality=90),
    'cardinal-fly-strip': dict(n=6, fw=660, size=(291, 212)),
    'cardinal-fly-letter-strip': dict(n=6, fw=660, size=(291, 212)),
    # feet kept over the perch while he drops onto it (frame 3 = cardinal-perched)
    'cardinal-land-strip': dict(n=4, fw=720, size=(263, 278), shifts=[(85, 0), (74, 0), (-6, 0), (0, 0)]),
    'cardinal-land-letter-strip': dict(src='cardinal-land-strip', n=4, fw=720, size=(263, 278),
                                       shifts=[(85, 0), (74, 0), (-6, 0), (0, 0)], letter=True),
    # a hop in place: frames 2 and 3 moved back over the feet of frame 1
    'cardinal-hop-strip': dict(n=3, fw=820, size=(218, 224), shifts=[(0, 0), (60, 10), (120, 20)]),
}
# beak tip in each land frame (source px, before the shifts), for the letter he carries
LAND_BEAK = [(175, 238), (153, 253), (193, 280), (155, 278)]

# Single paintings shown at the standing scale / the cardinal's scale (kept whole-canvas)
STAND_STILLS = ['yeti-sitting', 'yeti-sitting-lookback', 'yeti-snow', 'yeti-standing-rail']
FAR_STILLS = ['yeti-far-sit']
BIRD_STILLS = {'cardinal-perched': 0, 'cardinal-perched-tilt': 0, 'cardinal-asleep': 0,
               'cardinal-perched-letter': -52}     # dx: the letter painting stands 52 px right


def letter_from_painting():
    """The envelope he holds in cardinal-perched-letter, and its offset from the beak tip."""
    a = load('cardinal-perched-letter')
    x0, y0, x1, y1 = 5, 335, 248, 660
    env = a[y0:y1, x0:x1].copy()
    ys, xs = np.mgrid[y0:y1, x0:x1]
    r, g = env[..., 0], env[..., 1]
    keep = (xs < 215) | ((r - g) < 90)          # beyond x 215 the body begins: keep paper only
    keep &= ~((ys < 348) & (xs > 165))           # not the beak itself
    env[~keep] = 0
    return env, (x0 - 172, y0 - 325)            # beak tip of that painting is at (172, 325)


def build_strip(name, spec):
    src = spec.get('src', name)
    a = load(src)
    n, fw = spec['n'], spec['fw']
    fh = a.shape[0]
    shifts = spec.get('shifts') or [(0, 0)] * n
    env = None
    if spec.get('letter'):
        env, eoff = letter_from_painting()
        k = 1 / 2.36                              # perched px -> land-strip px
        env_s = resize_pm(env, (round(env.shape[1] * k), round(env.shape[0] * k)))
    frames = []
    for i in range(n):
        f = a[:, i * fw:(i + 1) * fw].copy()
        if env is not None:
            bx, by = LAND_BEAK[i]
            ex, ey = round(bx + eoff[0] * k), round(by + eoff[1] * k)
            canvas = np.zeros_like(f)
            h, w = env_s.shape[:2]
            canvas[ey:ey + h, ex:ex + w] = env_s[:max(0, min(h, fh - ey)), :max(0, min(w, fw - ex))]
            # envelope over the bird ("over" compositing, straight alpha)
            ea = canvas[..., 3:4] / 255.0
            fa = f[..., 3:4] / 255.0
            oa = ea + fa * (1 - ea)
            f[..., :3] = np.where(oa > 0, (canvas[..., :3] * ea + f[..., :3] * fa * (1 - ea)) / np.maximum(oa, 1e-4), 0)
            f[..., 3:4] = oa * 255
        f = shift(f, *shifts[i])
        if spec.get('lie'):
            box = tuple(v / 2.0 for v in LIE_BOX)
            f = box_resize(f, box, LIE_SIZE)
        elif spec.get('size'):
            f = resize_pm(f, spec['size'])
        frames.append(f)
    return np.concatenate(frames, axis=1)


def check_art_js():
    """art.js mirrors STRIPS: warn when frame counts or boxes differ."""
    path = os.path.join(ROOT, 'porch', 'js', 'art.js')
    try:
        text = open(path, encoding='utf-8').read()
    except OSError:
        return
    import re
    for name, spec in STRIPS.items():
        if spec.get('lie'):
            fw, fh = LIE_SIZE
        elif spec.get('size'):
            fw, fh = spec['size']
        else:
            fw, fh = spec['fw'], 500 if 'far' not in name else 100
        key = name.replace('-strip', '')
        m = re.search(r"'" + re.escape(key) + r"':\s*\{\s*n:\s*(\d+),\s*fw:\s*(\d+),\s*fh:\s*(\d+)", text)
        if not m:
            print('  art.js: STRIPS has no entry for', key)
        elif (int(m.group(1)), int(m.group(2)), int(m.group(3))) != (spec['n'], fw, fh):
            print('  art.js: STRIPS[%s] is %s, build says n %d, %dx%d' % (key, m.groups(), spec['n'], fw, fh))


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
    only = set(sys.argv[1:])                  # optional: build only these output names
    def wanted(n):
        return not only or n in only

    for v in VIEWS if not only or 'views' in only else []:
        name = 'view-' + v
        if not os.path.exists(os.path.join(SRC, name + '-day.png')):
            continue
        day, mask = key_sky(load(name + '-day'))
        written.append(save(day, name + '-day', quality=78))
        if os.path.exists(os.path.join(SRC, name + '-night.png')):
            # the painted night: check it has the same outline as the day (top of the
            # land in each column, where the sky is the flat colour), then key it with
            # the day's mask, un-mixing its own dark sky from the edges
            nsrc = load(name + '-night')
            def horizon(a):
                s = np.median(a[:4, :, :3].reshape(-1, 3), axis=0)
                m = np.sqrt(((a[:600, :, :3] - s) ** 2).sum(-1)) < 12
                return np.argmin(m, axis=0)
            dh = np.abs(horizon(load(name + '-day')) - horizon(nsrc))
            print('  night outline vs day: mean %.1f px, 99%% %.0f px' % (dh.mean(), np.percentile(dh, 99)))
            night = key_sky(nsrc, mask)[0]
        else:
            night = make_night(day)
        written.append(save(night, name + '-night', quality=72))
        print('view', v)
    x0, y0, x1, y1 = BELL_BOX
    for p, bell_out in PORCHES.items() if not only or 'porches' in only else []:
        if not os.path.exists(os.path.join(SRC, p + '-day.png')):
            continue
        for tod in ('day', 'night'):
            if tod == 'day':
                arr = load(p + '-day')
            else:
                # painted at night with the lantern already lit: used as it is
                painted = os.path.join(SRC, p + '-night.png')
                arr = load(p + '-night') if os.path.exists(painted) else make_night(load(p + '-day'))
            bell = arr[y0:y1, x0:x1].copy()
            arr = arr.copy()
            arr[y0:y1, x0:x1] = 0            # the bell lives in its own file
            written.append(save(arr, p + '-' + tod, quality=78))
            written.append(save(bell, bell_out + '-' + tod))
        print('porch', p)
    bx0, by0, bx1, by1 = BRANCH_BOX
    for b in BRANCHES if not only or 'branches' in only else []:
        src = 'branch-' + b
        if not os.path.exists(os.path.join(SRC, src + '.png')):
            continue
        a = load(src)
        ys, xs = np.where(a[..., 3] > 6)
        assert xs.min() >= bx0 and ys.min() >= by0 and xs.max() < bx1 and ys.max() < by1, src + ' outside BRANCH_BOX'
        a = a[by0:by1, bx0:bx1]
        written.append(save(a, src + '-day', quality=80))
        written.append(save(make_night(a), src + '-night', quality=74))
        print('branch', b)
    for c in CLOUDS if not only or 'clouds' in only else []:
        if not os.path.exists(os.path.join(SRC, c + '.png')):
            continue
        a, box = crop_resize(load(c), CLOUD_W)
        written.append(save(a, c + '-day', quality=76))
        written.append(save(cloud_look(a, (0.23, 0.26, 0.34), 0.5), c + '-night', quality=72))
        written.append(save(cloud_look(a, (0.80, 0.83, 0.88), 0.85), c + '-grey-day', quality=76))
        written.append(save(cloud_look(a, (0.17, 0.19, 0.25), 0.8), c + '-grey-night', quality=72))
        print('cloud', c, a.shape[1], 'x', a.shape[0])
    for src, (out, w, h) in CUTOUTS.items():
        if not wanted(out) or not os.path.exists(os.path.join(SRC, src + '.png')):
            continue
        day, box = crop_resize(load(src), w, h)
        written.append(save(day, out + '-day'))
        painted = os.path.join(SRC, src + '-night.png')
        night = crop_resize(load(src + '-night'), w, h)[0] if os.path.exists(painted) else make_night(day)
        written.append(save(night, out + '-night'))
        print('cut-out', src, 'source box', box, '->', day.shape[1], 'x', day.shape[0])

    def pair_out(arr, out, q=QUALITY, qn=74):
        written.append(save(arr, out + '-day', quality=q))
        written.append(save(make_night(arr), out + '-night', quality=qn))

    for src, (out, dx, dy) in LYING.items():
        if wanted(out) and os.path.exists(os.path.join(SRC, src + '.png')):
            pair_out(box_resize(shift(load(src), dx, dy), LIE_BOX, LIE_SIZE), out)
            print('lying', out)
    for src, (out, box, size) in SOLO.items():
        if wanted(out) and os.path.exists(os.path.join(SRC, src + '.png')):
            written.append(save(box_resize(load(src), box, size), out))
            print('solo', out)
    for name, spec in STRIPS.items():
        src = spec.get('src', name)
        if not wanted(name.replace('-strip', '')) or not os.path.exists(os.path.join(SRC, src + '.png')):
            continue
        arr = build_strip(name, spec)
        out = name.replace('-strip', '')
        q = spec.get('quality', 78)
        pair_out(arr, out, q, q - 6)
        print('strip', out, spec['n'], 'frames ->', arr.shape[1], 'x', arr.shape[0])
    for src in STAND_STILLS + FAR_STILLS:
        if wanted(src) and os.path.exists(os.path.join(SRC, src + '.png')):
            pair_out(load(src), src, 80, 74)
            print('still', src)
    side = round(1254 * BIRD_S)
    for src, dx in BIRD_STILLS.items():
        if wanted(src) and os.path.exists(os.path.join(SRC, src + '.png')):
            pair_out(resize_pm(shift(load(src), dx, 0), (side, side)), src, 86, 80)
            print('bird', src, side)
    check_art_js()
    total = sum(os.path.getsize(f) for f in written)
    print('%d files, %.2f MB' % (len(written), total / 1048576.0))


if __name__ == '__main__':
    sys.exit(main())
