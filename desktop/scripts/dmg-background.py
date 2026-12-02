#!/usr/bin/env python3
"""Draws the DMG window background (640 × 400 pt, at 1x and 2x): paper colour, a soft arrow from
where Finder puts Quran.app (160, 190) to Applications (480, 190), and one line of instruction.
Usage: dmg-background.py <out-dir> <fonts-dir>"""
import sys
from PIL import Image, ImageDraw, ImageFont

out, fonts = sys.argv[1], sys.argv[2]
PAPER, INK, MUTED, ARROW = (247, 242, 233), (31, 64, 54), (128, 118, 104), (196, 184, 164)

for scale in (1, 2):
    s = lambda v: int(round(v * scale))
    img = Image.new("RGB", (s(640), s(400)), PAPER)
    d = ImageDraw.Draw(img)
    # The arrow: a dashed shaft and an open head, between the two icons.
    y, x0, x1 = s(190), s(250), s(390)
    dash, gap = s(10), s(7)
    x = x0
    while x < x1 - s(14):
        d.line([(x, y), (min(x + dash, x1 - s(14)), y)], fill=ARROW, width=s(3))
        x += dash + gap
    d.line([(x1 - s(16), y - s(13)), (x1, y), (x1 - s(16), y + s(13))], fill=ARROW, width=s(3), joint="curve")
    title = ImageFont.truetype(f"{fonts}/Literata.ttf", s(22))
    small = ImageFont.truetype(f"{fonts}/Inter.ttf", s(13))
    d.text((s(320), s(56)), "Quran for Mac", font=title, fill=INK, anchor="mm")
    d.text((s(320), s(330)), "Drag Quran to Applications to install", font=small, fill=MUTED, anchor="mm")
    img.save(f"{out}/bg@{scale}x.png", dpi=(72 * scale, 72 * scale))
