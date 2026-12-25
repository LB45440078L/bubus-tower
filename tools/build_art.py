"""Draws every non-Bubu sprite and texture in the game (original pixel art).

    python tools/build_art.py         (needs: pip install pillow numpy)

Outputs assets/sprites.png + sprites.json, assets/decor.png,
and assets/tower_1..5.png / plat_1..5.png (one pair per tower theme).
"""
import json, math, random
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "assets"
INK = (74, 32, 48)
C = 40


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


class Spr:
    """A small canvas: draw fills, call outline(), then draw the face on top."""
    def __init__(s, w=C, h=C):
        s.im = Image.new("RGBA", (w, h)); s.d = ImageDraw.Draw(s.im)
    def ell(s, cx, cy, rx, ry, c): s.d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=c)
    def rect(s, x, y, w, h, c): s.d.rectangle([x, y, x + w - 1, y + h - 1], fill=c)
    def poly(s, pts, c): s.d.polygon(pts, fill=c)
    def px(s, pts, c):
        for x, y in pts: s.im.putpixel((int(x), int(y)), (*c[:3], 255))
    def shade(s, fn):
        """fn(x, y) -> colour or None, only over already painted pixels."""
        for y in range(s.im.height):
            for x in range(s.im.width):
                if s.im.getpixel((x, y))[3]:
                    c = fn(x, y)
                    if c: s.im.putpixel((x, y), (*c, 255))
    def outline(s, c=INK):
        a = np.array(s.im)[..., 3] > 0
        p = np.pad(a, 1)
        n = (p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]) & ~a
        for y, x in zip(*np.nonzero(n)): s.im.putpixel((int(x), int(y)), (*c, 255))
    def face(s, cx, cy, gap=5, angry=False, cheeks=(255, 150, 160), mouth=True):
        for k in (-1, 1):
            x = cx + k * gap
            s.rect(x - 1, cy - 1, 2, 4, INK); s.px([(x - 1, cy - 1)], (255, 255, 255))
            if angry: s.px([(x - k * 1 - (k > 0), cy - 3), (x - (k > 0) , cy - 4 + 0), (x + k * 1 - (k > 0), cy - 4)], INK)
            s.rect(x + k * 3 - 1, cy + 3, 3, 2, cheeks)
        if mouth: s.px([(cx - 2, cy + 3), (cx - 1, cy + 4), (cx, cy + 3), (cx + 1, cy + 4), (cx + 2, cy + 3)], INK)


def slime(f, base, horns=False):
    sq = [0, 1, 2, 1][f]
    s = Spr(); hi, lo = mix(base, (255, 255, 255), .45), mix(base, (60, 20, 90), .3)
    rx, ry = 12 + sq, 11 - sq
    cy = 37 - ry
    if horns:
        for k in (-1, 1): s.poly([(20 + k * 5, cy - ry + 3), (20 + k * 11, cy - ry - 5), (20 + k * 10, cy - ry + 6)], (255, 220, 140))
    s.ell(20, cy, rx, ry, base); s.rect(20 - rx, cy, rx * 2 + 1, ry, base)
    s.shade(lambda x, y: lo if y > 34 and not (horns and y < cy - ry) else None)
    s.outline()
    s.ell(14 - sq, cy - ry + 5, 2, 1, hi); s.px([(18, cy - ry + 3), (19, cy - ry + 3)], hi)
    s.face(21, cy + 1, 5, angry=horns)
    return s


def ball(f):
    s = Spr(); a0 = f * math.pi / 16
    for i in range(8):
        a = a0 + i * math.pi / 4
        p = lambda r, d: (20 + math.cos(a + d) * r, 20 + math.sin(a + d) * r)
        s.poly([p(11, -.28), p(17.5, 0), p(11, .28)], (255, 214, 110))
    s.ell(20, 20, 12, 12, (232, 62, 92))
    s.shade(lambda x, y: (176, 34, 82) if (x - 16) ** 2 + (y - 15) ** 2 > 160 and (x - 20) ** 2 + (y - 20) ** 2 <= 150 else None)
    s.outline()
    s.ell(15, 13, 2, 2, (255, 170, 176))
    s.rect(14, 17, 4, 5, (255, 255, 255)); s.rect(22, 17, 4, 5, (255, 255, 255))
    s.rect(16, 18, 2, 3, INK); s.rect(22, 18, 2, 3, INK)
    s.d.line([(12, 14), (17, 17)], fill=INK, width=2); s.d.line([(27, 14), (22, 17)], fill=INK, width=2)
    s.d.line([(16, 26), (20, 24), (24, 26)], fill=INK)
    return s


def bat(f):
    s = Spr(); up = [-9, -3, 6, -1][f]; w = (142, 104, 206); b = (176, 140, 236)
    for k in (-1, 1):
        s.poly([(20 + k * 6, 18), (20 + k * 12, 18 + up), (20 + k * 18, 19 + up), (20 + k * 16, 24 + up // 2),
                (20 + k * 12, 23 + up // 3), (20 + k * 8, 26)], w)
        s.poly([(20 + k * 3, 14), (20 + k * 8, 6), (20 + k * 9, 16)], b)
    s.ell(20, 20, 9, 9, b)
    s.shade(lambda x, y: (150, 112, 214) if y > 25 and abs(x - 20) < 9 else None)
    s.outline(); s.face(20, 19, 4); s.px([(18, 24), (22, 24)], (255, 255, 255))
    return s


PESO = [".XXXXXX..", ".XX...XX.", "XXXXXXXXX", ".XX...XX.", "XXXXXXXXX", ".XXXXXX..", ".XX......", ".XX......", ".XX......"]


#        radius, metal, dark, light, centre (or None)
COINS = {1: (9, (206, 212, 230), (104, 108, 146), (255, 255, 255), None), 5: (11, (255, 208, 84), (190, 108, 36), (255, 244, 188), None),
         10: (12, (206, 212, 230), (176, 98, 36), (255, 255, 255), (255, 208, 84)), 20: (13, (255, 196, 70), (92, 92, 140), (255, 246, 190), (226, 232, 246))}


def coin(f, v):
    """Philippine pesos, spinning: silver P1, brass P5, two-tone P10 and P20."""
    s = Spr(); r, c, dark, lite, core = COINS[v]; rx = round(r * [1, .74, .38, .08, .38, .74][f]) or 1
    s.ell(20, 20, rx, r, c); edge = mix(c, (120, 60, 60), .35)
    s.shade(lambda x, y: edge if x > 20 + rx * .66 or y > 20 + r * .74 else None)
    if core and rx > 2: s.ell(20, 20, max(1, round((r - 3) * rx / r)), r - 3, core)
    s.outline((92, 48, 48))
    if rx > 5:
        for y, row in enumerate(PESO):
            for k, x in enumerate(range(9) if f == 0 else [0, 1, 3, 5, 7, 8]):
                if row[x] == "X": s.px([((16 if f == 0 else 17) + k, 16 + y)], dark)
    elif rx > 2: s.rect(20, 15, 1, 11, dark)
    if rx > 2: s.px([(20 - rx + 1, 17), (20 - rx + 1, 18), (20 - rx + 2, 15)], lite)
    return s


DIGITS = {"+": ["...", ".X.", "XXX", ".X.", "..."], "1": [".X.", "XX.", ".X.", ".X.", "XXX"], "2": ["XX.", "..X", ".X.", "X..", "XXX"], "5": ["XXX", "X..", "XX.", "..X", "XX."], "0": ["XXX", "X.X", "X.X", "X.X", "XXX"]}


def gain(n):
    """Little '+P n' that floats up from a coin."""
    s = Spr(); c = (236, 240, 255) if n == 1 else (255, 230, 130); x = 1 if n > 9 else 5
    def dig(ch, x):
        for y, row in enumerate(DIGITS[ch]):
            for k, v in enumerate(row):
                if v == "X": s.rect(x + k * 2, 15 + y * 2, 2, 2, c)
    dig("+", x)
    for y, row in enumerate(PESO):
        for k, v in enumerate(row):
            if v == "X": s.px([(x + 7 + k, 15 + y)], c)
    s.px([(x + 8, 24), (x + 9, 24)], c)
    for k, ch in enumerate(str(n)): dig(ch, x + 18 + k * 8)
    s.outline((74, 32, 60)); return s


def glow():
    """Dithered halo for lanterns and doors."""
    s = Spr(80, 80); a = np.zeros((80, 80, 4), np.uint8); B = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
    for y in range(80):
        for x in range(80):
            d = math.hypot(x - 39.5, y - 39.5) / 40
            if (1 - d) * 1.05 > (B[y % 4][x % 4] + .5) / 16: a[y, x] = (255, 206, 120, 70)
    s.im = Image.fromarray(a); return s


HEART = ["..XXX...XXX..", ".XXXXX.XXXXX.", "XXXXXXXXXXXXX", "XXXXXXXXXXXXX", "XXXXXXXXXXXXX", ".XXXXXXXXXXX.",
         "..XXXXXXXXX..", "...XXXXXXX...", "....XXXXX....", ".....XXX.....", "......X......"]


def heart(col, dy=0, glow=True):
    s = Spr(); lo = mix(col, (90, 10, 60), .35)
    for y, r in enumerate(HEART):
        for x, ch in enumerate(r):
            if ch == "X": s.px([(14 + x, 15 + y + dy)], lo if x + y > 15 or (x > 10 and y > 2) else col)
    s.outline()
    if glow: s.rect(16, 17 + dy, 3, 2, mix(col, (255, 255, 255), .8)); s.px([(16, 19 + dy)], mix(col, (255, 255, 255), .8))
    return s


def star(f, col=(255, 226, 110)):
    s = Spr(); w = [1, .82, .5, .82][f]
    s.poly([(20 + math.sin(i * math.pi / 5) * (12 if i % 2 == 0 else 5.5) * w, 21 - math.cos(i * math.pi / 5) * (12 if i % 2 == 0 else 5.5)) for i in range(10)], col)
    s.shade(lambda x, y: mix(col, (230, 110, 90), .45) if x + y * .6 > 38 else None)
    s.outline()
    if f != 2: s.px([(17, 20), (17, 21), (22, 20), (22, 21), (19, 23), (20, 23)], INK); s.px([(18, 14), (18, 15), (19, 13)], (255, 255, 240))
    return s


def bubble(big=False):
    n = 80 if big else C; s = Spr(n, n); c = n // 2; r = 35 if big else 12
    yy, xx = np.mgrid[:n, :n]; d = np.hypot(xx - c, yy - c); a = np.zeros((n, n, 4), np.uint8)
    a[d <= r] = (170, 230, 255, 60 if big else 120); a[(d <= r) & (d > r - 2)] = (190, 240, 255, 255)
    ang = np.arctan2(yy - c, xx - c)
    a[(d < r - 4) & (d > r - (9 if big else 7)) & (ang > -2.7) & (ang < -1.9)] = (255, 255, 255, 255)
    a[(d < r - 3) & (d > r - 6) & (ang > .5) & (ang < 1.1)] = (255, 190, 230, 255)
    s.im = Image.fromarray(a); s.d = ImageDraw.Draw(s.im)
    return s


def snow():
    s = Spr(); w = (236, 250, 255)
    for i in range(3):
        a = i * math.pi / 3 + math.pi / 2; dx, dy = math.cos(a), math.sin(a)
        s.d.line([(20 - dx * 11, 20 - dy * 11), (20 + dx * 11, 20 + dy * 11)], fill=w, width=2)
        for k in (-1, 1):
            for t in (-.8, .8):
                s.d.line([(20 + k * dx * 6, 20 + k * dy * 6), (20 + k * (dx * 6 + math.cos(a + t) * 4), 20 + k * (dy * 6 + math.sin(a + t) * 4))], fill=(150, 214, 255), width=1)
    s.outline((60, 70, 140)); return s


def lantern(f):
    s = Spr(); on = f > 0; post = (120, 84, 130)
    s.rect(18, 16, 4, 22, post); s.rect(14, 35, 12, 3, post)
    g = [(96, 88, 130), (255, 214, 110), (255, 236, 160)][f]
    s.rect(13, 5, 14, 13, g); s.poly([(11, 5), (29, 5), (20, -1)], (214, 96, 128) if on else (120, 84, 130))
    s.outline()
    if on: s.rect(17, 9 - f % 2, 6, 6, (255, 255, 240)); s.px([(16, 7), (23, 15)], (255, 255, 240))
    return s


def spring(f):
    s = Spr(); h = [10, 4, 14][f]
    s.rect(18, 38 - h, 5, h, (255, 240, 224)); s.shade(lambda x, y: (222, 190, 190) if x > 20 else None)
    s.ell(20, 37 - h, 14, 6, (240, 96, 134)); s.rect(6, 38 - h, 29, 8, (0, 0, 0, 0))
    s.rect(18, 38 - h, 5, h, (255, 240, 224))
    s.outline(); y = 34 - h
    s.rect(11, y, 4, 2, (255, 230, 236)); s.rect(19, y - 2, 4, 2, (255, 230, 236)); s.rect(27, y, 3, 2, (255, 230, 236))
    return s


def balloon():
    s = Spr(40, 80)
    for y, r in enumerate(HEART):
        for x, ch in enumerate(r):
            if ch == "X": s.rect(1 + x * 3 - 1, 3 + y * 3, 3, 3, (255, 104, 142) if x + y < 15 else (214, 58, 116))
    s.outline(); s.ell(9, 10, 3, 3, (255, 214, 226))
    for y in range(36, 80): s.px([(20 + round(math.sin(y / 7) * 1.4), y)], (240, 220, 240))
    return s


# --------------------------------------------------- the King and his court
POO, POO_HI, POO_LO = (142, 86, 58), (190, 128, 84), (104, 58, 52)
GOLD, GOLD_LO = (255, 212, 92), (214, 142, 52)


def crown_on(s, cx, y, w=9):
    """A little crown whose base sits on row y."""
    s.poly([(cx - w, y), (cx - w - 1, y - 9), (cx - w // 2, y - 5), (cx, y - 12), (cx + w // 2, y - 5), (cx + w + 1, y - 9), (cx + w, y)], GOLD)
    s.rect(cx - w, y - 2, w * 2 + 1, 3, GOLD_LO)


def crown_gems(s, cx, y, w=9):
    s.rect(cx - 1, y - 6, 3, 3, (240, 84, 128)); s.px([(cx - w + 2, y - 5), (cx + w - 2, y - 5)], (120, 214, 255)); s.px([(cx - w + 1, y - 1), (cx, y - 1), (cx + w - 1, y - 1)], (255, 244, 190))


def king(f):
    """0 grin, 1 grin (breath), 2 leap, 3 dizzy, 4 furious, 5 ouch, 6 shadow, 7 laugh."""
    s = Spr(72, 72); b = 1 if f == 1 else 0; dark = f == 6
    crown_on(s, 38, 17 + b)
    s.poly([(27, 28 + b), (33, 18 + b), (43, 13 + b), (46, 17 + b), (44, 24 + b), (48, 30 + b)], POO)
    s.ell(37, 30 + b, 14, 7, POO); s.ell(36, 42 + b, 22, 10, POO); s.ell(36, 58, 30, 11, POO)
    # each fold: light on top, shade underneath
    folds = [(37, 30 + b, 14, 7), (36, 42 + b, 22, 10), (36, 58, 30, 11)]
    def tone(x, y):
        if y < 18 + b and s.im.getpixel((x, y))[:3] in (GOLD, GOLD_LO): return None
        for cx, cy, rx, ry in reversed(folds):
            d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            if d <= 1.05: return POO_LO if (y - cy) / ry + (x - cx) / rx * .35 > .62 else POO_HI if (y - cy) / ry + (x - cx) / rx * .5 < -.72 else POO
        return None
    s.shade(tone)
    if dark: s.shade(lambda x, y: (40, 24, 62))
    s.outline((22, 12, 40) if dark else INK)
    if dark:
        for k in (-1, 1): s.poly([(36 + k * 4, 41), (36 + k * 13, 36), (36 + k * 13, 43), (36 + k * 6, 44)], (255, 96, 120))
        s.d.line([(26, 53), (31, 57), (41, 57), (46, 53)], fill=(255, 96, 120), width=2); return s
    crown_gems(s, 38, 17 + b)
    W, y = (255, 255, 255), 40 + b
    if f in (0, 1, 2, 4):
        for k in (-1, 1):
            s.ell(36 + k * 9, y, 6, 7, INK); s.ell(36 + k * 9, y, 5, 6, W); s.ell(37 + k * 8, y + (2 if f != 2 else -1), 2, 3, INK); s.px([(36 + k * 8, y + (0 if f != 2 else -3))], W)
            if f != 2: s.poly([(36 + k * 3, y - 3), (36 + k * 16, y - 9), (36 + k * 16, y - 5), (36 + k * 4, y)], POO_LO if f != 4 else INK)
    elif f == 3:
        for k in (-1, 1):
            s.ell(36 + k * 9, y, 6, 7, INK); s.ell(36 + k * 9, y, 5, 6, W); s.d.arc([33 + k * 9, y - 3, 39 + k * 9, y + 4], 20, 330, fill=INK); s.px([(36 + k * 9, y)], INK)
    else:                                                       # > < eyes
        for k in (-1, 1): s.d.line([(36 + k * 14, y - 4), (36 + k * 6, y), (36 + k * 14, y + 4)], fill=INK, width=2)
    if f in (0, 1): s.d.chord([25, 47, 47, 61], 0, 180, fill=INK); s.rect(28, 55, 5, 2, W); s.rect(37, 55, 5, 2, W); s.ell(36, 59, 4, 1, (236, 92, 110))
    elif f == 2: s.ell(36, 56, 5, 5, INK); s.ell(36, 58, 3, 2, (236, 92, 110))
    elif f == 3: s.d.line([(26, 56), (30, 53), (34, 57), (38, 53), (42, 57), (46, 54)], fill=INK, width=2); s.rect(38, 57, 4, 5, (236, 92, 110))
    elif f == 4: s.d.chord([25, 50, 47, 66], 180, 360, fill=INK); s.rect(28, 55, 16, 2, W)
    elif f == 5: s.ell(36, 56, 7, 3, INK)
    else: s.d.chord([23, 42, 49, 66], 0, 180, fill=INK); s.rect(27, 54, 18, 2, W); s.ell(36, 61, 6, 3, (236, 92, 110))
    for k in (-1, 1): s.ell(36 + k * 20, 51, 3, 2, (236, 130, 120))
    return s


def pig(f):
    """0-3 trot, 4 snorting, 5 sent flying."""
    s = Spr(); P, D, L = (255, 170, 188), (232, 122, 150), (255, 206, 214); up = [0, 1, 0, 1][f] if f < 4 else 0; y = 27 - up
    if f != 5:
        for k, x in enumerate((10, 15, 23, 28)): s.rect(x, 32, 3, 6 - (2 if f < 4 and (k + f) % 2 else 0), D)
    s.ell(19, y, 12, 9, P); s.ell(27, y - 3, 8, 8, P)
    for k in (0, 7): s.poly([(21 + k, y - 9), (22 + k, y - 15), (27 + k, y - 9)], D)
    s.shade(lambda x, yy: D if yy > y + 5 and yy < 32 else L if yy < y - 5 and 10 < x < 20 else None)
    s.outline(); s.d.arc([3, y - 6, 9, y], 60, 340, fill=D)
    s.ell(33, y - 1, 3, 4, D); s.px([(32, y - 1), (34, y - 1), (32, y), (34, y)], INK)
    if f == 5:
        s.d.line([(23, y - 7), (26, y - 4)], fill=INK); s.d.line([(26, y - 7), (23, y - 4)], fill=INK)
        s.im = s.im.transpose(Image.FLIP_TOP_BOTTOM); s.d = ImageDraw.Draw(s.im); return s
    s.rect(25, y - 5, 2, 4, INK); s.px([(25, y - 5)], (255, 255, 255)); s.ell(25, y + 2, 1, 1, (255, 120, 140))
    if f == 4:
        s.d.line([(22, y - 8), (28, y - 6)], fill=INK)
        for q in (0, 3): s.px([(37, y - 3 + q), (38, y - 4 + q), (39, y - 4 + q)], (255, 255, 255))
    return s


def bomb():
    s = Spr(); s.poly([(16, 17), (22, 10), (23, 17)], POO); s.ell(20, 19, 6, 4, POO); s.ell(20, 27, 10, 6, POO)
    s.shade(lambda x, y: POO_LO if y > 28 or (y in (22, 23) and x > 18) else POO_HI if x < 16 and y < 27 else None); s.outline()
    for k in (-1, 1): s.rect(20 + k * 4 - 1, 24, 2, 3, INK)
    return s


def wave(f):
    """A curl of stink that runs along the floor."""
    s = Spr(); c, l = (150, 206, 96), (214, 244, 150); h = [0, 2, 1][f]
    s.poly([(8, 39), (12, 27 - h), (20, 17 - h), (29, 17 - h), (33, 23 - h), (30, 27 - h), (26, 23 - h), (22, 26), (24, 33), (32, 39)], c)
    s.shade(lambda x, y: l if x + y < 41 - h else (96, 158, 88) if y > 34 else None); s.outline((48, 84, 62)); return s


def love(f):
    s = Spr(); z = 1 if f else 0
    for y, r in enumerate(HEART):
        for x, ch in enumerate(r):
            if ch == "X": s.rect(7 + x * 2, 8 + y * 2 - z, 2, 2, (255, 120, 170) if x + y < 15 else (232, 70, 136))
    s.outline((130, 30, 90)); s.rect(11, 12 - z, 4, 3, (255, 226, 240)); s.rect(11, 16 - z, 2, 2, (255, 226, 240)); return s


def crown():
    s = Spr(); crown_on(s, 20, 37, 8); s.outline(); crown_gems(s, 20, 37, 8); return s


def marker(f):
    s = Spr(); c = (255, 92, 120)
    for i in range(0, 360, 45): s.d.arc([4 + f * 3, 15 + f, 36 - f * 3, 25 - f], i, i + 28, fill=c, width=2)
    return s


def cloudlet():
    s = Spr(80, 40); c = (196, 214, 132)
    for x, y, rx, ry in [(16, 22, 13, 8), (32, 18, 15, 10), (50, 18, 15, 10), (65, 22, 12, 8), (40, 25, 30, 8)]: s.ell(x, y, rx, ry, c)
    s.shade(lambda x, y: (140, 168, 98) if y > 26 else (232, 242, 176) if y < 14 else None); s.outline((66, 84, 62)); return s


def stink():
    """Swirling shield, dithered so the King shows through."""
    n = 96; s = Spr(n, n); yy, xx = np.mgrid[:n, :n]; d = np.hypot((xx - 47.5) / 46, (yy - 50) / 44); an = np.arctan2(yy - 50, xx - 47.5)
    band = np.sin(an * 3 + d * 9) > .1; a = np.zeros((n, n, 4), np.uint8)
    a[(d < 1) & (d > .72) & band] = (176, 224, 108, 255); a[(d < .98) & (d > .9)] = (120, 178, 92, 255); a[(d < .72) & (d > .5) & band & ((xx + yy) % 2 == 0)] = (176, 224, 108, 255)
    s.im = Image.fromarray(a); return s


def sprites():
    rows = {
        "slime": [slime(f, (120, 220, 172)) for f in range(4)],
        "grump": [slime(f, (240, 134, 150), True) for f in range(4)],
        "ball": [ball(f) for f in range(4)], "bat": [bat(f) for f in range(4)],
        **{f"coin{v}": [coin(f, v) for f in range(6)] for v in COINS},
        "heart": [heart((255, 92, 124)), heart((255, 92, 124), -1)],
        "star": [star(f) for f in range(4)], "bubble": [bubble()], "snow": [snow()],
        "lantern": [lantern(f) for f in range(3)], "spring": [spring(f) for f in range(3)],
        "gain": [gain(v) for v in COINS],
        "pig": [pig(f) for f in range(6)], "bomb": [bomb()], "wave": [wave(f) for f in range(3)], "love": [love(f) for f in range(2)],
        "crown": [crown()], "marker": [marker(f) for f in range(2)],
        "ui": [heart((88, 74, 136), 0, False), star(0, (88, 74, 136))],
    }
    sheet = Image.new("RGBA", (72 * 8, C * len(rows) + 80 + 72)); meta = {}
    for r, (n, fr) in enumerate(rows.items()):
        for i, s in enumerate(fr): sheet.paste(s.im, (i * C, r * C))
        meta[n] = [0, r * C, C, C, len(fr)]
    y = C * len(rows)
    sheet.paste(bubble(True).im, (0, y)); meta["shield"] = [0, y, 80, 80, 1]
    sheet.paste(balloon().im, (80, y)); meta["balloon"] = [80, y, 40, 80, 1]
    sheet.paste(glow().im, (120, y)); meta["glow"] = [120, y, 80, 80, 1]
    sheet.paste(cloudlet().im, (200, y)); meta["cloudlet"] = [200, y, 80, 40, 1]
    sheet.paste(stink().im, (280, y - 16)); meta["stink"] = [280, y - 16, 96, 96, 1]
    for f in range(8): sheet.paste(king(f).im, (f * 72, y + 80))
    meta["king"] = [0, y + 80, 72, 72, 8]
    sheet.save(OUT / "sprites.png", optimize=True); (OUT / "sprites.json").write_text(json.dumps(meta))


# ------------------------------------------------------------------ textures
#          wall       mortar     accent     plat top   plat side  trim
THEMES = [("#7a68b4", "#51448a", "#a493d8", "#ffd3ea", "#c77fbe", "#8a4f9e"),
          ("#ab6492", "#77406f", "#dc92b8", "#c4f5d4", "#5fb898", "#38807c"),
          ("#5e8fc4", "#3b6299", "#9fd0ee", "#f2fdff", "#86c4e6", "#4c86bc"),
          ("#a86a62", "#743f50", "#e09c74", "#ffe6a6", "#e59a4e", "#a85a40"),
          ("#5254a6", "#33337a", "#8a88e0", "#ffeaa0", "#d59a5a", "#8c5470")]


def tower(i, t):
    wall, mortar, acc = map(rgb, t[:3]); random.seed(i * 7 + 1)
    W, H = 256, 192; im = Image.new("RGB", (W, H), mortar); d = ImageDraw.Draw(im)
    bw, bh = 32, 16
    for r in range(H // bh):
        for c in range(-1, W // bw + 1):
            x0 = c * bw + (bw // 2 if r % 2 else 0); y0 = r * bh
            rnd = random.Random((c % (W // bw)) * 97 + r * 13 + i * 991)
            k = rnd.random(); col = mix(wall, acc, .28) if k < .12 else mix(wall, mortar, .3) if k < .3 else wall
            d.rectangle([x0 + 1, y0 + 1, x0 + bw - 2, y0 + bh - 2], fill=col)
            d.line([x0 + 2, y0 + 1, x0 + bw - 3, y0 + 1], fill=mix(col, acc, .6))
            d.line([x0 + 1, y0 + 2, x0 + 1, y0 + bh - 3], fill=mix(col, acc, .35))
            d.line([x0 + 2, y0 + bh - 2, x0 + bw - 2, y0 + bh - 2], fill=mix(col, mortar, .55))
            if rnd.random() < .3:
                sx, sy = x0 + rnd.randint(5, 24), y0 + rnd.randint(5, 10)
                d.line([sx, sy, sx + rnd.randint(1, 4), sy], fill=mix(col, mortar, .5)); d.point([sx + 1, sy + 1], fill=mix(col, mortar, .5))
            if k > .94:       # carved heart
                hx, hy = x0 + 13, y0 + 5
                for yy, row in enumerate(["XX.XX", "XXXXX", ".XXX.", "..X.."]):
                    for xx, ch in enumerate(row):
                        if ch == "X" and 0 <= hx + xx < W: im.putpixel((hx + xx, hy + yy), acc)
    im.save(OUT / f"tower_{i}.png", optimize=True)


# Each platform kind is one 40px band: 24px of top surface, then 16px of front.
KINDS = ["stone", "crumble", "ice", "beltR", "beltL", "lift", "cloud", "wall"]


def plat(i, t):
    wall, mortar, acc, top, side, trim = map(rgb, t); W = 80
    im = Image.new("RGB", (W, 40 * len(KINDS)))
    for k, kind in enumerate(KINDS):
        d = ImageDraw.Draw(im); y = k * 40; tp, sd, tr = top, side, trim
        if kind == "crumble": tp, sd, tr = mix(top, (190, 150, 130), .55), mix(side, (130, 90, 90), .6), (92, 58, 72)
        if kind == "ice": tp, sd, tr = (226, 250, 255), (132, 206, 244), (76, 134, 206)
        if kind.startswith("belt"): tp, sd, tr = (104, 98, 140), (72, 64, 106), (46, 40, 74)
        if kind == "lift": tp, sd, tr = (255, 236, 150), (240, 178, 72), (168, 92, 48)
        if kind == "cloud": tp, sd, tr = (255, 255, 255), (222, 216, 248), (170, 160, 220)
        if kind == "wall": tp, sd, tr = mix(top, side, .3), mix(side, top, .15), trim
        d.rectangle([0, y, W, y + 23], fill=tp); d.rectangle([0, y + 24, W, y + 39], fill=sd)
        if kind == "wall":
            for x in (0, 40): d.rectangle([x, y, x, y + 23], fill=tr); d.rectangle([x, y + 24, x, y + 31], fill=tr); d.rectangle([x + 20, y + 32, x + 20, y + 39], fill=tr)
            d.line([0, y + 31, W, y + 31], fill=tr); d.line([0, y + 39, W, y + 39], fill=tr); d.line([0, y + 24, W, y + 24], fill=mix(sd, tp, .6)); d.line([0, y + 32, W, y + 32], fill=mix(sd, tp, .6))
            continue
        d.line([0, y + 24, W, y + 24], fill=mix(tp, (255, 255, 255), .6)); d.line([0, y + 38, W, y + 39], fill=tr); d.rectangle([0, y + 38, W, y + 39], fill=tr)
        if kind == "stone":
            for x in range(W):          # dripping icing edge
                dp = [3, 4, 5, 5, 4, 3, 3, 3, 4, 6, 7, 7, 6, 4, 3, 3, 3, 4, 4, 3][x % 20]
                d.line([x, y + 24, x, y + 24 + dp], fill=tp); im.putpixel((x, y + 25 + dp), mix(sd, tr, .5))
            for x in (4, 24, 46, 66): d.rectangle([x, y + 34, x + 5, y + 35], fill=mix(sd, tp, .35))
            for x in range(0, W, 40): d.rectangle([x, y, x, y + 23], fill=mix(tp, sd, .5))
            for x, yy in [(9, 6), (30, 15), (52, 9), (70, 17)]: d.rectangle([x, y + yy, x + 2, y + yy + 1], fill=mix(tp, sd, .45))
        if kind == "crumble":
            for x0 in (0, 27, 53): d.line([x0 + 6, y, x0 + 10, y + 10, x0 + 5, y + 17, x0 + 9, y + 25, x0 + 5, y + 31, x0 + 8, y + 38], fill=tr)
            for x0 in (14, 40, 66): d.line([x0, y + 24, x0 + 3, y + 29, x0, y + 34], fill=mix(sd, tr, .6))
        if kind == "ice":
            for x0 in (6, 34, 58): d.line([x0, y + 20, x0 + 10, y + 5], fill=(255, 255, 255)); d.line([x0 + 4, y + 20, x0 + 14, y + 5], fill=(255, 255, 255)); d.line([x0, y + 35, x0 + 6, y + 27], fill=(214, 244, 255))
        if kind.startswith("belt"):
            for x0 in range(0, W, 20):
                for j in range(24):
                    q = (j if j < 12 else 23 - j) // 2; q = q if kind[-1] == "R" else 6 - q
                    for e in range(4): im.putpixel(((x0 + q + e) % W, y + j), (255, 214, 110))
                d.ellipse([x0 + 3, y + 27, x0 + 12, y + 36], fill=(150, 144, 190), outline=tr); d.rectangle([x0 + 7, y + 31, x0 + 8, y + 32], fill=tr)
        if kind == "lift":
            for x0 in range(0, W, 20): d.polygon([(x0 + 10, y + 27), (x0 + 5, y + 33), (x0 + 15, y + 33)], fill=(255, 246, 200)); d.rectangle([x0, y, x0 + 1, y + 23], fill=mix(tp, sd, .5))
        if kind == "cloud":
            for x in range(W): d.line([x, y + 24, x, y + 28 + round(3 * abs(math.sin(x * math.pi / 13.33)))], fill=(255, 255, 255))
    im.save(OUT / f"plat_{i}.png", optimize=True)


def decor():
    """48x64 cells: door a, b, c, exit, exit glow, window lit, window dark, vine."""
    sheet = Image.new("RGBA", (48 * 8, 64))
    def door(frame, wood, heart_=False, glow=False):
        s = Spr(48, 64)
        s.ell(24, 24, 21, 21, frame); s.rect(3, 24, 43, 40, frame)
        s.shade(lambda x, y: mix(frame, (60, 20, 80), .35) if (x // 7 + y // 9) % 2 and (x < 9 or x > 39 or y < 9) else None)
        s.ell(24, 25, 15, 15, INK); s.rect(9, 25, 31, 39, INK)
        if glow:
            for k, c in enumerate([(255, 170, 120), (255, 214, 130), (255, 246, 200)]): s.ell(24, 26, 14 - k * 4, 14 - k * 4, c); s.rect(10 + k * 4, 26, 29 - k * 8, 38, c)
        else:
            s.ell(24, 26, 13, 13, wood); s.rect(11, 26, 27, 38, wood)
            for x in (17, 24, 31): s.rect(x, 14, 1, 50, mix(wood, INK, .45))
            for y in (30, 52): s.rect(11, y, 27, 3, mix(wood, INK, .55))
            s.rect(33, 41, 3, 3, (255, 226, 120))
        if heart_:
            for y, r in enumerate(HEART):
                for x, ch in enumerate(r):
                    if ch == "X": s.px([(18 + x, 19 + y + 6)], (255, 92, 124) if x + y < 15 else (206, 48, 100))
        return s.im
    def window(lit):
        s = Spr(48, 64); f = (220, 200, 236) if lit else (120, 106, 160); g = (255, 206, 112) if lit else (52, 44, 92)
        s.ell(24, 24, 11, 11, f); s.rect(13, 24, 23, 23, f); s.rect(10, 46, 29, 4, f)
        s.outline((56, 40, 88)); s.ell(24, 25, 8, 8, g); s.rect(16, 25, 17, 20, g)
        if lit: s.shade(lambda x, y: (255, 240, 180) if 19 < x < 29 and 26 < y < 40 and im_eq(s, x, y, g) else None)
        s.rect(24, 17, 1, 28, (56, 40, 88)); s.rect(16, 32, 17, 1, (56, 40, 88)); return s.im
    def vine():
        s = Spr(48, 64); rnd = random.Random(4)
        for x0 in (10, 20, 31, 40):
            n = rnd.randint(22, 56)
            for y in range(n):
                x = x0 + round(math.sin(y / 5 + x0) * 2); s.rect(x, y, 2, 1, (70, 140, 116))
                if y % 6 == 2: k = 1 if y % 12 < 6 else -1; s.ell(x + k * 3, y, 2, 1, (120, 204, 140))
                if y % 17 == 9: s.ell(x - 1, y, 2, 2, (255, 170, 206)); s.px([(x - 1, y)], (255, 236, 150))
        return s.im
    for i, im in enumerate([door((255, 160, 200), (176, 84, 130)), door((140, 226, 214), (60, 132, 150)), door((255, 206, 120), (190, 110, 60)),
                            door((255, 226, 130), (240, 150, 170), True), door((255, 226, 130), (0, 0, 0), True, True), window(True), window(False), vine()]):
        sheet.paste(im, (i * 48, 0))
    sheet.save(OUT / "decor.png", optimize=True)


def im_eq(s, x, y, c): return s.im.getpixel((x, y))[:3] == c


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True); sprites(); decor()
    for i, t in enumerate(THEMES, 1): tower(i, t); plat(i, t)
