"""Make the bundled Japanese font: the characters this app draws on canvases (the places' titles in
resources/scenes.json, the UI words below, ASCII), cut out of Noto Sans JP (SIL Open Font License 1.1) at weights 400
and 700 -> fonts/walkjp-400.woff, fonts/walkjp-700.woff.

The canvases (the floor plan's labels, the hotspots' names, the loading spinner) would otherwise use the device's
fonts, and a Quest 3 set to English may have no Japanese font (the text would come out as boxes, or with Chinese glyph
shapes). Run again after adding places or UI text:

    python scripts/make_font.py [path to NotoSansJP-VF.ttf or NotoSansJP[wght].ttf]

Needs fontTools (pip install fonttools). The default font path is the Windows copy (C:/Windows/Fonts/NotoSansJP-VF.ttf);
the variable font is also on Google Fonts / github.com/notofonts/noto-cjk.
"""

import json
import os
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1] if len(sys.argv) > 1 else r"C:\Windows\Fonts\NotoSansJP-VF.ttf"
OUT = os.path.join(ROOT, "fonts")
# UI text drawn on canvases or shown in the page (keep in step with src/*.js and index.html)
UI = ["現在地：", "読み込み中", "X：図の切り替え", "野外", "ドラッグ：見回す / クリック：移動 / Backspace：戻る / M：図の切り替え / H：図",
      "…（）・、。"]


def main():
    with open(os.path.join(ROOT, "resources", "scenes.json"), encoding="utf-8") as f:
        data = json.load(f)
    chars = set(chr(c) for c in range(0x20, 0x7F))
    for sc in data["scenes"].values():
        chars |= set(sc["title"])
    for t in UI:
        chars |= set(t)
    text = "".join(sorted(chars))
    os.makedirs(OUT, exist_ok=True)
    src = TTFont(SRC)
    opts = subset.Options()
    opts.layout_features = ["*"]
    opts.name_IDs = ["*"]  # (keeps the copyright and the licence fields)
    opts.notdef_outline = True
    sub = subset.Subsetter(opts)
    sub.populate(text=text)
    sub.subset(src)
    for w in (400, 700):
        f = instancer.instantiateVariableFont(src, {"wght": w}, inplace=False)
        f.flavor = "woff"
        path = os.path.join(OUT, f"walkjp-{w}.woff")
        f.save(path)
        print(path, os.path.getsize(path), "bytes,", len(text), "characters")


if __name__ == "__main__":
    main()
