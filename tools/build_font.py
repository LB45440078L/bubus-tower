"""Makes assets/peso.ttf: one glyph, the Philippine peso sign, which the Jersey
fonts do not have. Drawn on Jersey's own pixel grid.   (needs: pip install fonttools)"""
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
src = TTFont(ROOT / "vendor/Jersey15-Regular.ttf")
upm, gs, cmap = src["head"].unitsPerEm, src.getGlyphSet(), src.getBestCmap()
from fontTools.pens.boundsPen import BoundsPen
bp = BoundsPen(gs); gs[cmap[ord("P")]].draw(bp)
x0, y0, x1, y1 = bp.bounds
rows = [".XXXXXX..", ".XX...XX.", "XXXXXXXXX", ".XX...XX.", "XXXXXXXXX", ".XXXXXX..", ".XX......", ".XX......", ".XX......", ".XX......"]
u = (y1 - y0) / len(rows)
pen = TTGlyphPen(None)
for r, row in enumerate(rows):
    x = 0
    while x < len(row):
        if row[x] == "X":
            e = x
            while e < len(row) and row[e] == "X": e += 1
            a, b, t, l = round(x0 + x * u), round(x0 + e * u), round(y1 - r * u), round(y1 - (r + 1) * u)
            pen.moveTo((a, l)); pen.lineTo((a, t)); pen.lineTo((b, t)); pen.lineTo((b, l)); pen.closePath(); x = e
        else: x += 1
adv = round(x0 * 2 + len(rows[0]) * u)
fb = FontBuilder(upm, isTTF=True)
fb.setupGlyphOrder([".notdef", "peso"]); fb.setupCharacterMap({0x20B1: "peso"})
fb.setupGlyf({".notdef": TTGlyphPen(None).glyph(), "peso": pen.glyph()})
fb.setupHorizontalMetrics({".notdef": (adv, 0), "peso": (adv, round(x0))})
fb.setupHorizontalHeader(ascent=src["hhea"].ascent, descent=src["hhea"].descent)
fb.setupNameTable({"familyName": "Bubu Peso", "styleName": "Regular"}); fb.setupOS2(sTypoAscender=src["hhea"].ascent, sTypoDescender=src["hhea"].descent); fb.setupPost()
fb.save(ROOT / "assets/peso.ttf")
print("upm", upm, "P bounds", bp.bounds, "unit", u)
