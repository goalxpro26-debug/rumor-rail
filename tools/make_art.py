#!/usr/bin/env python3
"""Rumor Rail - all art drawn in code with PIL. No AI images, no
downloads. A rainy market in Morocco: gray sky and wet cobbles, gray
buildings, ONE warm orange awning (the rival stall, right) with a
lantern glow, your stall left, a rain barrel / water tank, low angle.
Garments are drawn in near-white with gray shading and dark outlines
so the game can tint them at runtime with the garment color: the
SHAPE is the style, the TINT is the color.
"""
import math
import os
import random

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.join(os.path.dirname(HERE), "art")
os.makedirs(ART, exist_ok=True)

rng = random.Random(20261202)

OUT = (40, 30, 40, 255)
WHITE = (245, 242, 230, 255)
GOLD = (255, 205, 60, 255)
SKIN = (222, 178, 140, 255)
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

# Garment palette: near-white base, mid-gray shade, dark outline.
G_FILL = (238, 236, 230, 255)
G_SHADE = (196, 194, 186, 255)
G_DARK = (120, 118, 110, 255)
G_LINE = (48, 40, 48, 255)


def save(img, name):
    p = os.path.join(ART, name)
    img.save(p, "PNG")
    print("wrote", p, img.size)


def circle(d, cx, cy, r, fill, outline=None, width=1):
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=fill,
              outline=outline, width=width)


def rrect(d, box, rad, fill, outline=None, width=1):
    d.rounded_rectangle(box, radius=rad, fill=fill, outline=outline, width=width)


def background():
    W, H = 1136, 640
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Gray rainy sky gradient (PIL y 0..210).
    for y in range(210):
        t = y / 210
        c = (int(72 + 78 * t), int(78 + 76 * t), int(88 + 74 * t))
        d.line([(0, y), (W, y)], fill=c + (255,))
    # Rain clouds: darker gray blobs.
    for cx, cy, s in ((180, 40, 1.2), (520, 26, 1.0), (860, 48, 1.3)):
        for ox, oy, r in ((-40, 0, 26), (0, -10, 32), (40, 0, 26)):
            circle(d, int(cx + ox * s), int(cy + oy * s), int(r * s),
                   (58, 62, 72, 255))
    # Gray buildings with arched windows (PIL y 90..210).
    buildings = [
        (0, 120, 200, (96, 98, 108, 255)),
        (210, 100, 180, (112, 108, 104, 255)),
        (400, 130, 150, (88, 92, 102, 255)),
        (560, 105, 170, (104, 100, 96, 255)),
        (740, 125, 160, (92, 96, 108, 255)),
        (910, 100, 226, (108, 104, 100, 255)),
    ]
    for x0, y0, w, col in buildings:
        d.rectangle([x0, y0, x0 + w, 210], fill=col, outline=OUT, width=2)
        # Flat roof lip.
        d.rectangle([x0 - 4, y0 - 6, x0 + w + 4, y0], fill=(70, 70, 78, 255),
                    outline=OUT, width=2)
        for wx in (x0 + 24, x0 + w - 52):
            # Arched window: rect + half circle top.
            d.rectangle([wx, y0 + 34, wx + 28, y0 + 76],
                        fill=(60, 70, 84, 255), outline=OUT, width=2)
            d.pieslice([wx, y0 + 20, wx + 28, y0 + 48], 180, 360,
                       fill=(60, 70, 84, 255), outline=OUT)
    # Minaret silhouette, far right.
    d.rectangle([1040, 30, 1062, 210], fill=(80, 82, 92, 255), outline=OUT, width=2)
    d.polygon([(1036, 30), (1051, 8), (1066, 30)], fill=(70, 70, 78, 255),
              outline=OUT)
    d.rectangle([1032, 110, 1070, 118], fill=(70, 70, 78, 255), outline=OUT)
    # Street band (PIL y 210..640): wet cobbles, darker at top.
    for y in range(210, 640):
        t = (y - 210) / 430
        c = (int(74 - 14 * t), int(74 - 14 * t), int(80 - 12 * t))
        d.line([(0, y), (W, y)], fill=c + (255,))
    # Cobble dots, denser near the bottom (low angle).
    for _ in range(900):
        x = rng.randint(0, W)
        y = rng.randint(230, 635)
        s = 2 + int((y - 210) / 430 * 5)
        d.ellipse([x, y, x + s, y + s // 2 + 1],
                  fill=(95, 95, 102, 90))
    # Puddles with sky reflection.
    for cx, cy, rw, rh in ((300, 560, 130, 18), (700, 600, 170, 22),
                           (950, 540, 110, 15), (120, 610, 100, 14)):
        d.ellipse([cx - rw, cy - rh, cx + rw, cy + rh],
                  fill=(120, 135, 155, 200), outline=(170, 185, 205, 255), width=2)
        d.ellipse([cx - rw + 18, cy - rh + 5, cx + rw - 30, cy + rh - 6],
                  fill=(150, 165, 185, 160))
    # ---- Your stall, left (gray/white awning, fabric bolts).
    d.line([(60, 250), (60, 470)], fill=OUT, width=4)
    d.line([(300, 250), (300, 470)], fill=OUT, width=4)
    for i in range(6):
        d.rectangle([60 + i * 40, 236, 60 + (i + 1) * 40, 262],
                    fill=(235, 232, 225, 255) if i % 2 == 0 else (120, 122, 130, 255))
    d.polygon([(56, 236), (304, 236), (294, 222), (66, 222)],
              fill=(200, 198, 192, 255), outline=OUT)
    d.rectangle([66, 420, 294, 470], fill=(110, 82, 54, 255), outline=OUT, width=2)
    # Folded fabric bolts on the counter (muted grays + one dusty rose).
    for j, fc in enumerate(((150, 150, 160, 255), (180, 170, 160, 255),
                            (200, 160, 150, 255), (140, 140, 150, 255))):
        d.rectangle([76 + j * 56, 398, 76 + j * 56 + 48, 420], fill=fc,
                    outline=OUT, width=2)
    # Small lantern on your stall (a little warmth, not the warm spot).
    circle(d, 180, 300, 16, (255, 200, 110, 255), OUT, 2)
    circle(d, 180, 300, 9, (255, 230, 160, 255))
    # ---- Rival stall, right: THE warm spot (orange awning + lantern glow).
    for r in (90, 70, 50):
        circle(d, 960, 300, r, (245, 140, 40, 28))
    d.line([(830, 250), (830, 470)], fill=OUT, width=4)
    d.line([(1090, 250), (1090, 470)], fill=OUT, width=4)
    for i in range(6):
        d.rectangle([830 + i * 43, 236, 830 + (i + 1) * 43, 262],
                    fill=(245, 140, 40, 255) if i % 2 == 0 else (255, 220, 150, 255))
    d.polygon([(826, 236), (1094, 236), (1084, 222), (836, 222)],
              fill=(235, 120, 30, 255), outline=OUT)
    d.rectangle([836, 420, 1084, 470], fill=(110, 82, 54, 255), outline=OUT, width=2)
    # Hanging garments on the rival stall (dark silhouettes).
    for j, gx in enumerate((860, 920, 980, 1040)):
        d.polygon([(gx, 262), (gx + 34, 262), (gx + 30, 330), (gx + 4, 330)],
                  fill=(60, 58, 66, 255), outline=OUT)
        d.line([(gx + 17, 262), (gx + 17, 250)], fill=OUT, width=2)
    # Big lantern under the orange awning.
    circle(d, 960, 300, 22, (255, 200, 110, 255), OUT, 3)
    circle(d, 960, 300, 12, (255, 235, 170, 255))
    d.rectangle([952, 276, 968, 282], fill=OUT)
    d.rectangle([952, 318, 968, 324], fill=OUT)
    # Orange light spill on the wet cobbles below the rival stall.
    for r in ((960, 520, 150, 16), (960, 545, 110, 12)):
        d.ellipse([r[0] - r[2], r[1] - r[3], r[0] + r[2], r[1] + r[3]],
                  fill=(245, 150, 50, 70))
    # ---- Rain barrel / water tank, centre-right.
    d.ellipse([620, 470, 720, 492], fill=(70, 76, 86, 255), outline=OUT, width=2)
    d.rectangle([620, 470, 720, 590], fill=(96, 104, 116, 255), outline=OUT, width=3)
    d.ellipse([620, 578, 720, 600], fill=(70, 76, 86, 255), outline=OUT, width=2)
    d.rectangle([620, 500, 720, 508], fill=(60, 64, 74, 255))
    d.rectangle([620, 540, 720, 548], fill=(60, 64, 74, 255))
    # Water surface + tap.
    d.ellipse([628, 472, 712, 488], fill=(140, 170, 195, 255), outline=OUT, width=2)
    d.rectangle([712, 540, 730, 548], fill=(180, 180, 190, 255), outline=OUT, width=2)
    d.rectangle([724, 548, 730, 566], fill=(180, 180, 190, 255), outline=OUT, width=2)
    circle(d, 727, 574, 4, (140, 170, 195, 255), OUT, 1)
    # Measuring tape draped over the barrel rim.
    d.line([(640, 474), (700, 474)], fill=(255, 220, 120, 255), width=3)
    for x in range(644, 700, 8):
        d.line([(x, 474), (x, 478)], fill=OUT, width=1)
    save(img, "background.png")


def rain():
    """Full-screen diagonal rain streaks, transparent."""
    W, H = 1136, 640
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for _ in range(260):
        x = rng.randint(0, W)
        y = rng.randint(0, H)
        ln = rng.randint(18, 42)
        a = rng.randint(50, 120)
        d.line([(x, y), (x - 6, y + ln)], fill=(200, 215, 235, a), width=2)
    for _ in range(60):
        x = rng.randint(0, W)
        y = rng.randint(0, H)
        ln = rng.randint(30, 60)
        d.line([(x, y), (x - 8, y + ln)], fill=(220, 230, 245, 90), width=3)
    save(img, "rain.png")


def model_base():
    """The client figure, 190x330, front view. Neutral light robe so
    tinted garments read clearly over it."""
    W, H = 190, 330
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse([30, 318, 160, 326], fill=(0, 0, 0, 90))
    # Legs (light gray trousers base) + shoes.
    d.rectangle([72, 200, 90, 296], fill=(200, 198, 192, 255), outline=OUT, width=2)
    d.rectangle([100, 200, 118, 296], fill=(200, 198, 192, 255), outline=OUT, width=2)
    d.ellipse([62, 292, 92, 306], fill=(90, 70, 55, 255), outline=OUT, width=2)
    d.ellipse([98, 292, 128, 306], fill=(90, 70, 55, 255), outline=OUT, width=2)
    # Robe torso.
    rrect(d, [52, 76, 138, 208], 14, (226, 224, 218, 255), OUT, 3)
    # Arms.
    rrect(d, [40, 84, 58, 190], 8, (214, 212, 206, 255), OUT, 2)
    rrect(d, [132, 84, 150, 190], 8, (214, 212, 206, 255), OUT, 2)
    circle(d, 49, 192, 8, SKIN, OUT, 2)
    circle(d, 141, 192, 8, SKIN, OUT, 2)
    # Neck + measuring tape around the neck.
    d.rectangle([88, 62, 102, 80], fill=SKIN, outline=OUT, width=2)
    d.arc([78, 66, 112, 96], 0, 180, fill=(255, 220, 120, 255), width=5)
    d.line([(80, 88), (74, 130)], fill=(255, 220, 120, 255), width=5)
    d.line([(110, 88), (116, 130)], fill=(255, 220, 120, 255), width=5)
    # Head + hair + face.
    circle(d, 95, 42, 26, SKIN, OUT, 3)
    d.arc([69, 16, 121, 44], 180, 360, fill=(40, 30, 26, 255), width=10)
    circle(d, 86, 42, 2, (20, 20, 24, 255))
    circle(d, 104, 42, 2, (20, 20, 24, 255))
    d.arc([87, 48, 103, 58], 20, 160, fill=(20, 20, 24, 255), width=2)
    # Belt.
    d.rectangle([52, 160, 138, 170], fill=(150, 120, 80, 255), outline=OUT, width=2)
    save(img, "model.png")


def rival():
    """The rival tailor across the lane, 130x220."""
    W, H = 130, 220
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse([14, 210, 116, 216], fill=(0, 0, 0, 90))
    # Legs + shoes.
    d.rectangle([48, 150, 62, 204], fill=(60, 58, 66, 255), outline=OUT, width=2)
    d.rectangle([68, 150, 82, 204], fill=(60, 58, 66, 255), outline=OUT, width=2)
    d.ellipse([40, 200, 64, 210], fill=(40, 32, 28, 255), outline=OUT, width=2)
    d.ellipse([66, 200, 90, 210], fill=(40, 32, 28, 255), outline=OUT, width=2)
    # Apron over a shirt.
    rrect(d, [34, 70, 96, 158], 10, (90, 60, 50, 255), OUT, 3)
    rrect(d, [30, 66, 100, 100], 8, (220, 218, 210, 255), OUT, 2)
    # Arms akimbo.
    d.line([(36, 84), (18, 120)], fill=(220, 218, 210, 255), width=8)
    d.line([(94, 84), (112, 120)], fill=(220, 218, 210, 255), width=8)
    circle(d, 18, 122, 7, SKIN, OUT, 2)
    circle(d, 112, 122, 7, SKIN, OUT, 2)
    # Scissors in the right hand.
    circle(d, 116, 108, 5, (200, 200, 210, 255), OUT, 2)
    circle(d, 124, 116, 5, (200, 200, 210, 255), OUT, 2)
    d.line([(116, 108), (104, 96)], fill=(200, 200, 210, 255), width=3)
    d.line([(124, 116), (104, 96)], fill=(200, 200, 210, 255), width=3)
    # Head + cap + mustache + smug smile.
    circle(d, 65, 44, 24, SKIN, OUT, 3)
    d.pieslice([41, 16, 89, 44], 180, 360, fill=(245, 140, 40, 255), outline=OUT)
    d.rectangle([39, 26, 91, 32], fill=(235, 120, 30, 255), outline=OUT)
    circle(d, 57, 44, 2, (20, 20, 24, 255))
    circle(d, 73, 44, 2, (20, 20, 24, 255))
    d.arc([55, 52, 75, 60], 0, 180, fill=(40, 30, 26, 255), width=4)
    d.arc([57, 58, 73, 66], 200, 340, fill=(20, 20, 24, 255), width=2)
    save(img, "rival.png")


def stain():
    """Rain stain blotch for rotted clues, 60x40."""
    W, H = 60, 40
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for cx, cy, r in ((30, 20, 16), (18, 14, 9), (42, 26, 10), (24, 28, 7)):
        circle(d, cx, cy, r, (120, 80, 50, 255))
    d.ellipse([10, 8, 50, 32], outline=(90, 58, 34, 255), width=2)
    save(img, "stain.png")


def tape():
    """Tailor's measuring tape strip, 400x40."""
    W, H = 400, 40
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    rrect(d, [2, 8, 398, 32], 4, (255, 240, 190, 255), OUT, 2)
    for x in range(14, 392, 10):
        ln = 12 if (x - 14) % 50 == 0 else 6
        d.line([(x, 30), (x, 30 - ln)], fill=OUT, width=1)
    d.rectangle([2, 8, 14, 32], fill=(235, 64, 56, 255), outline=OUT, width=2)
    save(img, "tape.png")


def star():
    img = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pts = []
    for i in range(10):
        ang = -math.pi / 2 + i * math.pi / 5
        r = 30 if i % 2 == 0 else 13
        pts.append((32 + r * math.cos(ang), 32 + r * math.sin(ang)))
    d.polygon(pts, fill=GOLD, outline=OUT, width=2)
    save(img, "star.png")


def lock():
    img = Image.new("RGBA", (40, 52), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.arc([8, 4, 32, 28], 180, 360, fill=OUT, width=5)
    rrect(d, [6, 22, 34, 48], 5, (90, 95, 105, 255), OUT, 3)
    circle(d, 20, 32, 4, GOLD, OUT, 2)
    d.rectangle([18, 34, 22, 42], fill=GOLD, outline=OUT)
    save(img, "lock.png")


def particle():
    img = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    circle(d, 12, 12, 9, WHITE, OUT, 2)
    circle(d, 12, 12, 4, GOLD)
    save(img, "particle.png")


# ------------------------------------------------------------- garments ----
# Every garment is drawn in near-white / gray so the runtime tint
# (the garment color) shows through: shape = style, tint = color.

def gimg(w, h):
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    return img, ImageDraw.Draw(img)


def hat_warm():  # straw hat: wide flat brim + low dome
    img, d = gimg(120, 70)
    d.ellipse([6, 40, 114, 58], fill=G_FILL, outline=G_LINE, width=2)
    d.ellipse([38, 14, 82, 48], fill=G_FILL, outline=G_LINE, width=2)
    d.ellipse([38, 38, 82, 48], fill=G_SHADE, outline=G_LINE, width=1)
    for x in range(14, 108, 12):
        d.line([(x, 46), (x, 54)], fill=G_DARK, width=1)
    save(img, "hat_warm.png")


def hat_cool():  # beanie: dome + folded brim band
    img, d = gimg(120, 70)
    d.pieslice([30, 6, 90, 62], 180, 360, fill=G_FILL, outline=G_LINE)
    d.rectangle([30, 34, 90, 62], fill=G_FILL, outline=G_LINE, width=2)
    d.rectangle([30, 46, 90, 62], fill=G_SHADE, outline=G_LINE, width=2)
    for x in range(36, 88, 12):
        d.line([(x, 34), (x, 46)], fill=G_DARK, width=1)
    circle(d, 60, 8, 7, G_FILL, G_LINE, 2)
    save(img, "hat_cool.png")


def hat_fancy():  # fez: truncated cone + tassel
    img, d = gimg(120, 70)
    d.polygon([(42, 62), (78, 62), (72, 12), (48, 12)], fill=G_FILL,
              outline=G_LINE)
    d.rectangle([40, 58, 80, 64], fill=G_SHADE, outline=G_LINE, width=2)
    d.line([(72, 12), (88, 30)], fill=G_LINE, width=2)
    circle(d, 90, 34, 5, G_SHADE, G_LINE, 2)
    d.line([(48, 12), (72, 12)], fill=G_DARK, width=2)
    save(img, "hat_fancy.png")


def hat_plain():  # cap: low dome + small brim
    img, d = gimg(120, 70)
    d.pieslice([32, 10, 88, 58], 180, 360, fill=G_FILL, outline=G_LINE)
    d.rectangle([32, 34, 88, 50], fill=G_FILL, outline=G_LINE, width=2)
    d.ellipse([82, 44, 114, 56], fill=G_SHADE, outline=G_LINE, width=2)
    circle(d, 60, 12, 4, G_SHADE, G_LINE, 2)
    save(img, "hat_plain.png")


def hat_bright():  # sun hat: wide wavy brim + tall dome + band
    img, d = gimg(120, 70)
    d.polygon([(4, 52), (30, 44), (60, 48), (90, 44), (116, 52),
               (110, 58), (60, 62), (10, 58)], fill=G_FILL, outline=G_LINE)
    d.ellipse([40, 8, 80, 50], fill=G_FILL, outline=G_LINE, width=2)
    d.rectangle([40, 38, 80, 48], fill=G_SHADE, outline=G_LINE, width=1)
    save(img, "hat_bright.png")


def hat_sturdy():  # pith helmet: dome + stiff brim + band
    img, d = gimg(120, 70)
    d.ellipse([8, 44, 112, 60], fill=G_FILL, outline=G_LINE, width=2)
    d.pieslice([34, 6, 86, 52], 180, 360, fill=G_FILL, outline=G_LINE)
    d.rectangle([34, 30, 86, 46], fill=G_SHADE, outline=G_LINE, width=2)
    d.line([(34, 38), (86, 38)], fill=G_DARK, width=2)
    circle(d, 60, 8, 4, G_SHADE, G_LINE, 2)
    save(img, "hat_sturdy.png")


def top_warm():  # knit sweater: body + sleeves + ribbed collar
    img, d = gimg(150, 110)
    rrect(d, [48, 22, 102, 100], 10, G_FILL, G_LINE, 3)
    d.polygon([(48, 30), (22, 44), (30, 96), (48, 88)], fill=G_FILL,
              outline=G_LINE)
    d.polygon([(102, 30), (128, 44), (120, 96), (102, 88)], fill=G_FILL,
              outline=G_LINE)
    d.arc([62, 18, 88, 40], 0, 180, fill=G_SHADE, width=5)
    for y in range(30, 96, 10):
        d.line([(52, y), (98, y)], fill=G_DARK, width=1)
    d.rectangle([48, 88, 102, 100], fill=G_SHADE, outline=G_LINE, width=2)
    save(img, "top_warm.png")


def top_cool():  # denim jacket: body + lapels + buttons
    img, d = gimg(150, 110)
    rrect(d, [48, 22, 102, 100], 8, G_FILL, G_LINE, 3)
    d.polygon([(48, 30), (24, 42), (30, 94), (48, 88)], fill=G_FILL,
              outline=G_LINE)
    d.polygon([(102, 30), (126, 42), (120, 94), (102, 88)], fill=G_FILL,
              outline=G_LINE)
    d.polygon([(62, 24), (75, 24), (68, 52)], fill=G_SHADE, outline=G_LINE, width=1)
    d.polygon([(88, 24), (75, 24), (82, 52)], fill=G_SHADE, outline=G_LINE, width=1)
    for y in (58, 72, 86):
        circle(d, 75, y, 3, G_DARK, G_LINE, 1)
    d.rectangle([52, 58, 66, 70], fill=G_SHADE, outline=G_LINE, width=1)
    d.rectangle([84, 58, 98, 70], fill=G_SHADE, outline=G_LINE, width=1)
    save(img, "top_cool.png")


def top_fancy():  # embroidered caftan: flared body + wide sleeves
    img, d = gimg(150, 110)
    d.polygon([(58, 22), (92, 22), (108, 100), (42, 100)], fill=G_FILL,
              outline=G_LINE)
    d.polygon([(58, 30), (28, 44), (38, 84), (56, 76)], fill=G_FILL,
              outline=G_LINE)
    d.polygon([(92, 30), (122, 44), (112, 84), (94, 76)], fill=G_FILL,
              outline=G_LINE)
    d.polygon([(66, 24), (84, 24), (75, 44)], fill=G_SHADE, outline=G_LINE, width=1)
    for x, y in ((66, 60), (84, 60), (75, 76), (66, 88), (84, 88)):
        circle(d, x, y, 3, G_DARK, G_LINE, 1)
    d.line([(46, 96), (104, 96)], fill=G_DARK, width=2)
    save(img, "top_fancy.png")


def top_plain():  # plain tee
    img, d = gimg(150, 110)
    d.polygon([(52, 24), (98, 24), (98, 100), (52, 100)], fill=G_FILL,
              outline=G_LINE)
    d.polygon([(52, 26), (24, 38), (34, 62), (52, 54)], fill=G_FILL,
              outline=G_LINE)
    d.polygon([(98, 26), (126, 38), (116, 62), (98, 54)], fill=G_FILL,
              outline=G_LINE)
    d.arc([64, 20, 86, 38], 0, 180, fill=G_SHADE, width=4)
    save(img, "top_plain.png")


def top_bright():  # patterned shirt: tee + collar + dots
    img, d = gimg(150, 110)
    d.polygon([(52, 24), (98, 24), (98, 100), (52, 100)], fill=G_FILL,
              outline=G_LINE)
    d.polygon([(52, 26), (24, 38), (34, 62), (52, 54)], fill=G_FILL,
              outline=G_LINE)
    d.polygon([(98, 26), (126, 38), (116, 62), (98, 54)], fill=G_FILL,
              outline=G_LINE)
    d.polygon([(62, 24), (75, 24), (70, 38)], fill=G_SHADE, outline=G_LINE, width=1)
    d.polygon([(88, 24), (75, 24), (80, 38)], fill=G_SHADE, outline=G_LINE, width=1)
    for x, y in ((60, 52), (88, 52), (74, 66), (60, 80), (88, 80), (74, 92)):
        circle(d, x, y, 3, G_DARK)
    save(img, "top_bright.png")


def top_sturdy():  # work vest: body + pockets + straps
    img, d = gimg(150, 110)
    rrect(d, [48, 22, 102, 100], 8, G_FILL, G_LINE, 3)
    d.polygon([(48, 30), (24, 42), (30, 94), (48, 88)], fill=G_FILL,
              outline=G_LINE)
    d.polygon([(102, 30), (126, 42), (120, 94), (102, 88)], fill=G_FILL,
              outline=G_LINE)
    d.rectangle([54, 62, 72, 82], fill=G_SHADE, outline=G_LINE, width=2)
    d.rectangle([78, 62, 96, 82], fill=G_SHADE, outline=G_LINE, width=2)
    d.rectangle([54, 26, 72, 34], fill=G_SHADE, outline=G_LINE, width=1)
    d.rectangle([78, 26, 96, 34], fill=G_SHADE, outline=G_LINE, width=1)
    d.line([(75, 24), (75, 100)], fill=G_DARK, width=2)
    save(img, "top_sturdy.png")


def bottoms_warm():  # linen trousers: wide legs
    img, d = gimg(130, 110)
    d.polygon([(38, 12), (92, 12), (96, 100), (72, 100), (65, 40),
               (58, 100), (34, 100)], fill=G_FILL, outline=G_LINE)
    d.rectangle([38, 12, 92, 22], fill=G_SHADE, outline=G_LINE, width=2)
    d.line([(65, 22), (65, 40)], fill=G_DARK, width=2)
    save(img, "bottoms_warm.png")


def bottoms_cool():  # jeans: straight legs + pockets
    img, d = gimg(130, 110)
    d.polygon([(40, 12), (90, 12), (88, 100), (68, 100), (65, 44),
               (62, 100), (42, 100)], fill=G_FILL, outline=G_LINE)
    d.rectangle([40, 12, 90, 22], fill=G_SHADE, outline=G_LINE, width=2)
    d.polygon([(42, 22), (56, 22), (52, 36), (42, 36)], fill=G_SHADE,
              outline=G_LINE, width=1)
    d.polygon([(88, 22), (74, 22), (78, 36), (88, 36)], fill=G_SHADE,
              outline=G_LINE, width=1)
    d.line([(65, 22), (65, 44)], fill=G_DARK, width=2)
    save(img, "bottoms_cool.png")


def bottoms_fancy():  # silk skirt: flared A-line
    img, d = gimg(130, 110)
    d.polygon([(48, 12), (82, 12), (108, 100), (22, 100)], fill=G_FILL,
              outline=G_LINE)
    d.rectangle([46, 12, 84, 22], fill=G_SHADE, outline=G_LINE, width=2)
    d.line([(65, 26), (60, 96)], fill=G_DARK, width=1)
    d.line([(65, 26), (70, 96)], fill=G_DARK, width=1)
    d.ellipse([58, 96, 72, 102], fill=G_SHADE, outline=G_LINE, width=1)
    save(img, "bottoms_fancy.png")


def bottoms_plain():  # plain trousers
    img, d = gimg(130, 110)
    d.polygon([(40, 12), (90, 12), (88, 100), (68, 100), (65, 44),
               (62, 100), (42, 100)], fill=G_FILL, outline=G_LINE)
    d.rectangle([40, 12, 90, 20], fill=G_SHADE, outline=G_LINE, width=1)
    save(img, "bottoms_plain.png")


def bottoms_bright():  # patterned shorts + dots
    img, d = gimg(130, 110)
    d.polygon([(38, 12), (92, 12), (94, 58), (70, 58), (65, 34),
               (60, 58), (36, 58)], fill=G_FILL, outline=G_LINE)
    d.rectangle([38, 12, 92, 22], fill=G_SHADE, outline=G_LINE, width=2)
    for x, y in ((48, 34), (80, 34), (64, 46), (48, 50), (80, 50)):
        circle(d, x, y, 3, G_DARK)
    save(img, "bottoms_bright.png")


def bottoms_sturdy():  # cargo pants: legs + side pockets
    img, d = gimg(130, 110)
    d.polygon([(40, 12), (90, 12), (88, 100), (68, 100), (65, 44),
               (62, 100), (42, 100)], fill=G_FILL, outline=G_LINE)
    d.rectangle([40, 12, 90, 22], fill=G_SHADE, outline=G_LINE, width=2)
    d.rectangle([36, 52, 50, 70], fill=G_SHADE, outline=G_LINE, width=2)
    d.rectangle([80, 52, 94, 70], fill=G_SHADE, outline=G_LINE, width=2)
    d.line([(65, 22), (65, 44)], fill=G_DARK, width=2)
    save(img, "bottoms_sturdy.png")


def _shoe_pair(d, shape):
    """Two shoes side by side on a 130x48 canvas; shape draws one
    shoe at (x0, y0) with the given draw fn."""
    for x0 in (8, 68):
        shape(d, x0, 6)


def shoes_warm():  # sandals: sole + straps
    img, d = gimg(130, 48)
    def one(d, x0, y0):
        d.ellipse([x0, y0 + 22, x0 + 54, y0 + 38], fill=G_FILL,
                  outline=G_LINE, width=2)
        d.line([(x0 + 12, y0 + 24), (x0 + 22, y0 + 8)], fill=G_LINE, width=3)
        d.line([(x0 + 30, y0 + 24), (x0 + 22, y0 + 8)], fill=G_LINE, width=3)
        circle(d, x0 + 22, y0 + 8, 3, G_SHADE, G_LINE, 1)
    _shoe_pair(d, one)
    save(img, "shoes_warm.png")


def shoes_cool():  # sneakers: chunky + laces
    img, d = gimg(130, 48)
    def one(d, x0, y0):
        d.polygon([(x0, y0 + 36), (x0, y0 + 16), (x0 + 16, y0 + 10),
                   (x0 + 40, y0 + 18), (x0 + 54, y0 + 28), (x0 + 54, y0 + 36)],
                  fill=G_FILL, outline=G_LINE)
        d.rectangle([x0, y0 + 32, x0 + 54, y0 + 38], fill=G_SHADE,
                    outline=G_LINE, width=1)
        for lx in (24, 30, 36):
            d.line([(x0 + lx, y0 + 12), (x0 + lx + 4, y0 + 18)],
                   fill=G_DARK, width=2)
    _shoe_pair(d, one)
    save(img, "shoes_cool.png")


def shoes_fancy():  # babouche slippers: pointed curled toe
    img, d = gimg(130, 48)
    def one(d, x0, y0):
        d.polygon([(x0, y0 + 34), (x0 + 10, y0 + 14), (x0 + 34, y0 + 14),
                   (x0 + 54, y0 + 24), (x0 + 52, y0 + 30), (x0 + 44, y0 + 26),
                   (x0 + 34, y0 + 34)], fill=G_FILL, outline=G_LINE)
        d.ellipse([x0, y0 + 30, x0 + 54, y0 + 38], fill=G_SHADE,
                  outline=G_LINE, width=1)
        circle(d, x0 + 20, y0 + 16, 2, G_DARK)
    _shoe_pair(d, one)
    save(img, "shoes_fancy.png")


def shoes_plain():  # plain shoes: simple rounded
    img, d = gimg(130, 48)
    def one(d, x0, y0):
        d.polygon([(x0, y0 + 36), (x0, y0 + 20), (x0 + 14, y0 + 14),
                   (x0 + 40, y0 + 16), (x0 + 54, y0 + 28), (x0 + 54, y0 + 36)],
                  fill=G_FILL, outline=G_LINE)
        d.line([(x0, y0 + 32), (x0 + 54, y0 + 32)], fill=G_DARK, width=1)
    _shoe_pair(d, one)
    save(img, "shoes_plain.png")


def shoes_bright():  # trainers: stripes
    img, d = gimg(130, 48)
    def one(d, x0, y0):
        d.polygon([(x0, y0 + 36), (x0, y0 + 16), (x0 + 16, y0 + 10),
                   (x0 + 40, y0 + 18), (x0 + 54, y0 + 28), (x0 + 54, y0 + 36)],
                  fill=G_FILL, outline=G_LINE)
        for sx in (14, 22, 30):
            d.line([(x0 + sx, y0 + 14), (x0 + sx + 6, y0 + 30)],
                   fill=G_DARK, width=3)
        d.rectangle([x0, y0 + 32, x0 + 54, y0 + 38], fill=G_SHADE,
                    outline=G_LINE, width=1)
    _shoe_pair(d, one)
    save(img, "shoes_bright.png")


def shoes_sturdy():  # boots: tall shaft
    img, d = gimg(130, 48)
    def one(d, x0, y0):
        d.rectangle([x0 + 8, y0 + 2, x0 + 30, y0 + 30], fill=G_FILL,
                    outline=G_LINE, width=2)
        d.polygon([(x0 + 8, y0 + 30), (x0 + 30, y0 + 30), (x0 + 54, y0 + 30),
                   (x0 + 54, y0 + 38), (x0, y0 + 38)], fill=G_FILL,
                  outline=G_LINE)
        d.rectangle([x0, y0 + 34, x0 + 54, y0 + 38], fill=G_SHADE,
                    outline=G_LINE, width=1)
        for ly in (10, 16, 22):
            d.line([(x0 + 12, y0 + ly), (x0 + 26, y0 + ly)], fill=G_DARK, width=1)
    _shoe_pair(d, one)
    save(img, "shoes_sturdy.png")


def bag_warm():  # woven tote: trapezoid + handles + weave
    img, d = gimg(64, 84)
    d.polygon([(10, 26), (54, 26), (48, 78), (16, 78)], fill=G_FILL,
              outline=G_LINE)
    d.arc([16, 6, 30, 28], 180, 360, fill=G_LINE, width=3)
    d.arc([34, 6, 48, 28], 180, 360, fill=G_LINE, width=3)
    for y in range(34, 76, 8):
        d.line([(12, y), (52, y)], fill=G_DARK, width=1)
    save(img, "bag_warm.png")


def bag_cool():  # backpack: rounded + front pocket + straps
    img, d = gimg(64, 84)
    rrect(d, [12, 14, 52, 78], 12, G_FILL, G_LINE, 3)
    rrect(d, [20, 48, 44, 72], 6, G_SHADE, G_LINE, 2)
    d.line([(18, 14), (18, 40)], fill=G_DARK, width=3)
    d.line([(46, 14), (46, 40)], fill=G_DARK, width=3)
    circle(d, 32, 30, 4, G_DARK, G_LINE, 1)
    save(img, "bag_cool.png")


def bag_fancy():  # beaded clutch: small rounded + clasp + dots
    img, d = gimg(64, 84)
    rrect(d, [8, 34, 56, 72], 10, G_FILL, G_LINE, 3)
    d.line([(8, 48), (56, 48)], fill=G_DARK, width=2)
    circle(d, 32, 48, 4, G_SHADE, G_LINE, 2)
    for x, y in ((18, 58), (32, 60), (46, 58), (25, 66), (40, 66)):
        circle(d, x, y, 2, G_DARK)
    save(img, "bag_fancy.png")


def bag_plain():  # plain satchel: rect + flap + strap
    img, d = gimg(64, 84)
    d.rectangle([12, 26, 52, 76], fill=G_FILL, outline=G_LINE, width=2)
    d.polygon([(12, 26), (52, 26), (52, 46), (12, 46)], fill=G_SHADE,
              outline=G_LINE)
    d.line([(12, 10), (12, 26)], fill=G_LINE, width=3)
    d.line([(52, 10), (52, 26)], fill=G_LINE, width=3)
    circle(d, 32, 46, 3, G_DARK, G_LINE, 1)
    save(img, "bag_plain.png")


def bag_bright():  # patterned shoulder bag: rounded + dots + strap
    img, d = gimg(64, 84)
    d.line([(14, 8), (14, 30)], fill=G_LINE, width=3)
    d.line([(50, 8), (50, 30)], fill=G_LINE, width=3)
    rrect(d, [10, 28, 54, 78], 12, G_FILL, G_LINE, 3)
    for x, y in ((22, 44), (40, 44), (31, 56), (22, 66), (40, 66)):
        circle(d, x, y, 3, G_DARK)
    save(img, "bag_bright.png")


def bag_sturdy():  # leather duffel: cylinder + handles + straps
    img, d = gimg(64, 84)
    rrect(d, [8, 30, 56, 72], 10, G_FILL, G_LINE, 3)
    d.ellipse([8, 30, 20, 72], fill=G_SHADE, outline=G_LINE, width=2)
    d.ellipse([44, 30, 56, 72], fill=G_SHADE, outline=G_LINE, width=2)
    d.arc([20, 14, 32, 34], 180, 360, fill=G_LINE, width=3)
    d.arc([32, 14, 44, 34], 180, 360, fill=G_LINE, width=3)
    d.line([(24, 34), (24, 68)], fill=G_DARK, width=2)
    d.line([(40, 34), (40, 68)], fill=G_DARK, width=2)
    save(img, "bag_sturdy.png")


if __name__ == "__main__":
    background()
    rain()
    model_base()
    rival()
    stain()
    tape()
    star()
    lock()
    particle()
    for fn in (hat_warm, hat_cool, hat_fancy, hat_plain, hat_bright,
               hat_sturdy, top_warm, top_cool, top_fancy, top_plain,
               top_bright, top_sturdy, bottoms_warm, bottoms_cool,
               bottoms_fancy, bottoms_plain, bottoms_bright,
               bottoms_sturdy, shoes_warm, shoes_cool, shoes_fancy,
               shoes_plain, shoes_bright, shoes_sturdy, bag_warm,
               bag_cool, bag_fancy, bag_plain, bag_bright, bag_sturdy):
        fn()
    print("art done")
