#!/usr/bin/env python3
"""Rumor Rail - GD thumbnails from a real gameplay screenshot.
Rules enforced: JPG only; exact sizes 512x384 / 512x512 / 200x120 /
1280x720 / 1280x550; no squeezing (crops match target aspect exactly);
200x120 and 1280x550 have NO text, logo, or buttons; main sizes carry
large bold title text; no IP (all original art).
Usage: python3 tools/make_thumbnails.py [source.png]
Default source: verify/03-play.png (mid-play, mission banner already
expired, client dressed, rumor card + rail visible).
Layout (page coords, PNG y down = 640 - GUI y): HUD strip y 0-55,
rumor card x 24-292 y 60-390, model x 335-525 y 145-475, rail
x 560-1120 y 80-500 (rows at PNG y 80, 175, 270, 365, 460),
DELIVER x 900-1100 y 552-616, hint line y 616-635.
The 512 sizes crop the model + the first rail columns; their titles
sit low over the cobbles, clear of the client. The wide sizes crop
the full market; the 1280x720 title sits low over the cobbles, the
1280x550 has no title and starts below the HUD.
"""
import sys
import os
from PIL import Image, ImageDraw, ImageFont

FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
HERE = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.dirname(HERE)


def crop_exact(im, box, tw, th):
    """Crop `box` (x0,y0,x1,y1) adjusted to exactly tw:th aspect, centred."""
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    want = tw / th
    if w / h > want:
        nw = int(h * want)
        cx = (x0 + x1) // 2
        x0, x1 = cx - nw // 2, cx + nw // 2
    else:
        nh = int(w / want)
        cy = (y0 + y1) // 2
        y0, y1 = cy - nh // 2, cy + nh // 2
    return im.crop((x0, y0, x1, y1)).resize((tw, th), Image.LANCZOS)


def add_title(im, lines, y_frac, scale=1.0):
    """Large bold white title with dark outline, centred at y_frac."""
    d = ImageDraw.Draw(im)
    W, H = im.size
    fs = int(W * 0.115 * scale)
    font = ImageFont.truetype(FONT, fs)
    while True:
        widths = [d.textbbox((0, 0), ln, font=font,
                             stroke_width=max(2, fs // 12))[2] for ln in lines]
        if max(widths) <= int(W * 0.92) or fs <= 10:
            break
        fs = int(fs * 0.92)
        font = ImageFont.truetype(FONT, fs)
    lh = int(fs * 1.25)
    total = lh * len(lines)
    y = int(H * y_frac - total / 2)
    for line in lines:
        bb = d.textbbox((0, 0), line, font=font, stroke_width=max(2, fs // 12))
        tw = bb[2] - bb[0]
        d.text(((W - tw) / 2, y), line, font=font, fill=(255, 255, 255),
               stroke_width=max(2, fs // 12), stroke_fill=(20, 20, 40))
        y += lh
    return im


def save(im, path):
    im.convert('RGB').save(path, 'JPEG', quality=90)
    print('wrote', path, im.size)


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
        PROJ, 'verify', '03-play.png')
    im = Image.open(src).convert('RGB')
    out = os.path.join(PROJ, 'dist', 'gd-upload')
    os.makedirs(out, exist_ok=True)
    jobs = [
        # Model + rumor card edge + first rail columns. Starts y=60 so
        # the HUD (ends y=55) is excluded; ends y=580 so the hint line
        # (y 616) is excluded. Title low over the cobbles, clear of
        # the client's face.
        ('thumbnail_512x384.jpg', (24, 60, 760, 580), 512, 384,
         ['RUMOR RAIL'], 0.82, 0.8),
        # Model + first rail column, exact 1:1. Title low over the
        # cobbles.
        ('thumbnail_512x512.jpg', (280, 60, 800, 580), 512, 512,
         ['RUMOR RAIL'], 0.82, 0.8),
        # Model + rail band, no text: starts y=140 so the rumor card
        # title is excluded; ends y=560 so DELIVER and the hint line
        # are excluded.
        ('thumbnail_200x120.jpg', (300, 140, 900, 560), 200, 120,
         None, 0, 1.0),
        # Model-centred crop (same box as 512x384): the title lands over
        # the cobbles below the client, clear of the rail buttons, which
        # start at source x 635. The wide box (24,60,1112,600) put the
        # title over the BAG row and the OUTFIT line.
        ('thumbnail_1280x720.jpg', (24, 60, 760, 580), 1280, 720,
         ['RUMOR RAIL'], 0.82, 0.8),
        # Market band with client + rail, no title: starts y=140 so
        # the HUD and rumor title are excluded; ends y=560 so DELIVER
        # and the hint line are excluded.
        ('thumbnail_1280x550.jpg', (24, 140, 1112, 560), 1280, 550,
         None, 0, 1.0),
    ]
    for name, box, tw, th, title, y_frac, scale in jobs:
        img = crop_exact(im, box, tw, th)
        if title:
            img = add_title(img, title, y_frac, scale=scale)
        save(img, os.path.join(out, name))


if __name__ == '__main__':
    main()
