"""
make-chickens.py — the chickens, in every colour there is a painting for.

Reads millerton-porch/porch-art/hen-strip.png (the black hen) and any
hen-<colour>-strip.png beside it (six poses in a row, like the black hen: three walking,
then head forward, halfway down, down to peck) and writes, beside this script:
  hen-<colour>-day/-night.webp         30 px a frame: the chickens out on the lawn (the
                                       black hen's is made by build-art.py)
  henbig[-<colour>]-day/-night.webp    120 px a frame: the near lawn and the porch

The black hen's sheet has its poses in another order (see build-art.py); new sheets are
painted in the right order. art.js needs a STRIPS line for each strip this prints.

Run:  python porch/art/make-chickens.py
"""
import glob
import importlib.util
import os

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('build_art', os.path.join(HERE, 'build-art.py'))
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)

SMALL, BIG = 30, 120
BLACK_ORDER = [0, 1, 5, 4, 2, 3]


def strip(sheet, size, order):
    fw = sheet.shape[1] // 6
    frames = []
    for i in order:
        f = sheet[:, i * fw:(i + 1) * fw].copy()
        f[f[..., 3] < 10] = 0
        frames.append(B.resize_pm(f, (size, size)))
    return np.concatenate(frames, axis=1)


def main():
    for path in sorted(glob.glob(os.path.join(B.SRC, 'hen*-strip.png'))):
        src = os.path.basename(path)[:-4]                 # hen-strip, hen-white-strip
        colour = src[len('hen'):-len('-strip')]           # '', '-white'
        sheet = B.load(src)
        order = BLACK_ORDER if not colour else range(6)
        for stem, size in (('hen', SMALL), ('henbig', BIG)):
            day = strip(sheet, size, order)
            name = stem + colour
            if name == 'hen':
                continue                                  # build-art.py makes the black hen's small strip
            B.save(day, name + '-day', 92)
            B.save(B.make_night(day), name + '-night', 92)
            print("    '%s': { n: 6, fw: %d, fh: %d, g: 'pond' }," % (name, size, size))


if __name__ == '__main__':
    main()
