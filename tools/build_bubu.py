"""Cuts the Bubu strips into frames and packs them in one game-ready atlas.

    python tools/build_bubu.py        (needs: pip install pillow numpy scipy)

Every strip was drawn at a different scale, so each one is resized until the
head is the same width, then all colours are snapped to one shared palette.
Outputs assets/bubu.png, assets/bear.png (a recolour, used in the ending)
and assets/bubu.json (frame counts + anchor).
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parent.parent
HEAD_W = 42                     # head width in game pixels
CELL_W, CELL_H = 108, 92         # atlas cell
AX, AY = 54, 78                 # feet position inside a cell
# name, file, frames, head width in the source, is every frame on the floor?
SHEETS = [
    ("idle",   "bubuidle.png",               10, 121, True),
    ("walk",   "bubuwalk.png",                6, 168, True),
    ("run",    "buburun.png",                10, 117, True),
    ("jump",   "bubujump.png",               10, 118, False),
    ("attack", "bubuattackrubberhammer.png", 10,  78, True),
]
INK = np.array([74, 32, 32])
PALETTE = np.array([
    [74, 32, 32], [112, 58, 54], [255, 255, 255], [226, 214, 216], [190, 170, 176],
    [255, 178, 176], [240, 140, 140], [226, 74, 84], [172, 40, 58], [255, 112, 112],
    [250, 200, 72], [214, 142, 44], [255, 236, 150], [255, 150, 60],
])


def frames(path, n):
    """Label the opaque blobs; the n biggest are bodies, crumbs join the nearest."""
    a = np.array(Image.open(path).convert("RGBA")).astype(float)
    lab, k = nd.label(a[..., 3] > 60, np.ones((3, 3)))
    size = nd.sum(np.ones_like(lab), lab, range(1, k + 1))
    big = np.argsort(size)[::-1][:n] + 1
    big = sorted(big, key=lambda i: np.nonzero(lab == i)[1].mean())
    owner = np.zeros(k + 1, int)
    dist = [nd.distance_transform_edt(lab != b) for b in big]
    for i, sl in enumerate(nd.find_objects(lab), 1):
        if i in big:
            owner[i] = big.index(i) + 1
        elif size[i - 1] >= 6:
            owner[i] = 1 + int(np.argmin([d[sl][lab[sl] == i].min() for d in dist]))
    who = owner[lab]
    for i in range(n):
        f = a.copy()
        f[who != i + 1] = 0
        yield f


def shrink(f, ax, ay, s):
    """Area-average resize that puts source point (ax, ay) on the cell anchor."""
    al = f[..., 3:] / 255
    pre = np.concatenate([f[..., :3] * al, al * 255], 2).astype(np.uint8)
    dark = ((f[..., :3].sum(2) < 260) & (f[..., 3] > 127)).astype(np.uint8) * 255
    box = (ax - AX / s, ay - AY / s, ax + (CELL_W - AX) / s, ay + (CELL_H - AY) / s)
    pad = 400
    box = tuple(b + pad for b in box)
    def rs(ch):
        return np.array(Image.fromarray(np.pad(ch, pad)).resize((CELL_W, CELL_H), Image.BOX, box)).astype(float)
    c = np.stack([rs(pre[..., i]) for i in range(4)], 2)
    d = rs(dark) / 255
    alpha = c[..., 3] / 255
    rgb = c[..., :3] / np.maximum(alpha, .01)[..., None]
    out = np.zeros((CELL_H, CELL_W, 4), np.uint8)
    snap = PALETTE[((rgb[..., None, :] - PALETTE) ** 2).sum(-1).argmin(-1)]
    snap[d > .42] = INK          # keep thin outlines from washing out
    on = alpha > .45
    out[on, :3] = snap[on]
    out[on, 3] = 255
    return out


def hat_spot(cell):
    """Where a hat goes: middle of the white fur in the top rows of the head."""
    fur = (cell[..., :3].min(2) > 210) & (cell[..., 3] > 0)
    top = next(y for y in range(CELL_H) if fur[y].sum() >= 9)
    return [int(round(np.nonzero(fur[top:top + 10])[1].mean())), int(top)]


def main():
    rows, meta = [], {"cell": [CELL_W, CELL_H], "anchor": [AX, AY], "anims": {}}
    for r, (name, file, n, head, floor) in enumerate(SHEETS):
        fr = list(frames(ROOT / file, n))
        s = HEAD_W / head
        floor_y = np.median([np.nonzero(f[..., 3] > 127)[0].max() + 1 for f in fr])
        row = np.zeros((CELL_H, CELL_W * 10, 4), np.uint8)
        for i, f in enumerate(fr):
            white = (f[..., :3].min(2) > 215) & (f[..., 3] > 200)
            ax = np.nonzero(white)[1].mean()
            ay = floor_y if floor else np.nonzero(f[..., 3] > 127)[0].max() + 1
            row[:, i * CELL_W:(i + 1) * CELL_W] = shrink(f, ax, ay, s)
        rows.append(row)
        meta["anims"][name] = {"row": r, "count": n, "head": [hat_spot(row[:, i * CELL_W:(i + 1) * CELL_W]) for i in range(n)]}
    sheet = np.concatenate(rows)
    Image.fromarray(sheet).save(ROOT / "assets/bubu.png", optimize=True)
    bear = sheet.copy()          # white fur -> caramel, shading -> darker caramel
    for a, b in [((255, 255, 255), (201, 138, 88)), ((226, 214, 216), (170, 106, 66)),
                 ((190, 170, 176), (150, 90, 58)), ((255, 178, 176), (255, 150, 130))]:
        bear[(sheet[..., :3] == a).all(2) & (sheet[..., 3] > 0), :3] = b
    Image.fromarray(bear).save(ROOT / "assets/bear.png", optimize=True)
    (ROOT / "assets/bubu.json").write_text(json.dumps(meta))


if __name__ == "__main__":
    main()
