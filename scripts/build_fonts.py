#!/usr/bin/env python3
"""Rebuild the subsetted WOFF2 files after editing flashcard or interface text.

Usage:
    python scripts/build_fonts.py --source /path/to/full-fonts

The source directory should contain the original variable/static TTF files:
    NotoSansSC.ttf, NotoSerifSC.ttf, Newsreader.ttf, Newsreader-Italic.ttf,
    DMMono-Regular.ttf
Get them from https://github.com/google/fonts (directories: ofl/notosanssc,
ofl/notoserifsc, ofl/newsreader, ofl/dmmono). Requires fonttools + brotli.
"""
from __future__ import annotations

import argparse
from pathlib import Path

from fontTools import subset


ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "fonts"
FONTS = [
    ("NotoSansSC.ttf", "noto-sans-sc-subset.woff2"),
    ("NotoSerifSC.ttf", "noto-serif-sc-subset.woff2"),
    ("Newsreader.ttf", "newsreader-subset.woff2"),
    ("Newsreader-Italic.ttf", "newsreader-italic-subset.woff2"),
    ("DMMono-Regular.ttf", "dm-mono-subset.woff2"),
]
EXTRA = """ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,;:!?-_()[]{}<>/\\|@#$%^&*+=~`"'，。！？；：“”‘’（）《》〈〉【】〔〕、·—…「」『』～￥•→←↑↓✓☆∅Φ–‑％℃※§¶©®™°±×÷≤≥≠≈∞"""


def collect_characters() -> str:
    files = [ROOT / "index.html", ROOT / "app.js", *sorted((ROOT / "data").glob("*.js"))]
    chars: set[str] = set(EXTRA)
    for path in files:
        chars.update(path.read_text(encoding="utf-8"))
    chars = {c for c in chars if ord(c) >= 32 and c not in "\r\n\t"}
    return "".join(sorted(chars))


def build(source: Path, text_file: Path) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for src_name, out_name in FONTS:
        src = source / src_name
        if not src.exists():
            raise SystemExit(f"Missing source font: {src}")
        options = subset.Options()
        options.flavor = "woff2"
        options.with_zopfli = False
        options.layout_features = ["kern", "liga", "clig", "calt", "ccmp", "locl", "mark", "mkmk"]
        options.name_IDs = ["*"]
        options.name_legacy = True
        options.name_languages = ["*"]
        options.notdef_outline = True
        options.recommended_glyphs = True
        options.desubroutinize = True
        font = subset.load_font(str(src), options)
        subsetter = subset.Subsetter(options=options)
        subsetter.populate(text=text_file.read_text(encoding="utf-8"))
        subsetter.subset(font)
        target = OUT / out_name
        subset.save_font(font, str(target), options)
        print(f"{target.relative_to(ROOT)}  {target.stat().st_size / 1024:.1f} KB")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--source", required=True, type=Path, help="directory containing the full TTF files")
    args = parser.parse_args()
    corpus = collect_characters()
    scratch = ROOT / ".font-corpus.tmp"
    scratch.write_text(corpus, encoding="utf-8")
    try:
        print(f"corpus: {len(corpus)} unique characters")
        build(args.source, scratch)
    finally:
        scratch.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
