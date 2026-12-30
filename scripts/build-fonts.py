"""Subset the bundled fonts to the characters this game uses. Run again when text or songs are added.

  pip install fonttools brotli
  python3 scripts/build-fonts.py <folder with the source TTFs>

Sources (SIL Open Font License 1.1), from https://github.com/google/fonts/tree/main/ofl :
  mplusrounded1c/MPLUSRounded1c-{Medium,Bold,Black}.ttf
  notosanssymbols2/NotoSansSymbols2-Regular.ttf , notosansmath/NotoSansMath-Regular.ttf
"""
import sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

root, src = Path(__file__).resolve().parent.parent, Path(sys.argv[1])
out = root / "dist" / "fonts"
used = set()
for f in [*(root / "dist").glob("*.js"), *(root / "dist").glob("*.html")]:
    used |= set(f.read_text("utf-8"))
# Always keep ASCII, kana and common punctuation so small copy edits do not need a rebuild.
used |= {chr(c) for r in ((0x20, 0x7F), (0x3000, 0x3100), (0xFF01, 0xFF5F)) for c in range(*r)}
covered = set()


def build(name, target, chars):
    options = subset.Options(flavor="woff2", layout_features=["*"])
    font = subset.load_font(str(src / name), options)
    have = {c for c in chars if ord(c) in font.getBestCmap()}
    sub = subset.Subsetter(options)
    sub.populate(text="".join(sorted(have)))
    sub.subset(font)
    subset.save_font(font, str(out / target), options)
    return have


for w in ("Medium", "Bold", "Black"):
    have = build(f"MPLUSRounded1c-{w}.ttf", f"rounded-{w.lower()}.woff2", used)
covered |= have
for name, target, chars in (("NotoSansMath-Regular.ttf", "symbols-math.woff2", "↺⤨"), ("NotoSansSymbols2-Regular.ttf", "symbols.woff2", "⌫⚡✦✧")):
    covered |= build(name, target, set(chars))
(out / "chars.txt").write_text("".join(sorted(c for c in covered if ord(c) >= 0x20)), "utf-8")
print("covered", len(covered), "missing", sorted(c for c in used if c.isprintable() and c not in covered and ord(c) < 0x3000 or c not in covered and 0x4E00 <= ord(c)<0xA000))
