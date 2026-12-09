#!/usr/bin/env python3
"""Builds the app's sprite sheets from the artist mockups in tools/sprites/reference/.

  python3 tools/sprites/extract.py analyze   # find sprites, write .cache/<name>.json (+ cutout PNG)
  python3 tools/sprites/extract.py build     # cut out the chosen frames and write src/assets/sprites/*.png

Open tools/sprites/boxes.html?name=pip (via a local web server) after `analyze` to see
which blob number is which drawing, then edit PICKS below to change a frame.

Steps per frame: cut the sprite out of the mockup (transparent background, or a flood
fill of the dark backdrop for the Mechanic), snap it to its pixel-art grid, and place
it in a fixed-size frame so all frames line up on the same ground line.
"""
import colorsys
import json
import os
import subprocess
import sys
from collections import deque

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from pngread import read_png  # noqa: E402
from pixel import Layer, write_png  # noqa: E402

REF = os.path.join(HERE, "reference")
CACHE = os.path.join(HERE, ".cache")
OUT_DIR = os.path.join(HERE, "..", "..", "src", "assets", "sprites")
NAMES = ["mechanic", "pip", "shredasaurus", "squeaks", "embers"]


def load(name):
    """Decode the mockup (webp -> png via macOS sips, cached) and return an alpha mask."""
    os.makedirs(CACHE, exist_ok=True)
    png = os.path.join(CACHE, name + "-mockup.png")
    src = os.path.join(REF, name + "-mockup.webp")
    if not os.path.exists(png) or os.path.getmtime(png) < os.path.getmtime(src):
        subprocess.run(["sips", "-s", "format", "png", src, "--out", png], check=True, capture_output=True)
    w, h, px = read_png(png)
    if all(px[y][x][3] == 255 for y, x in ((2, 2), (h - 3, 2), (2, w - 3))):
        px = remove_backdrop(w, h, px)
    return w, h, px


def remove_backdrop(w, h, px, tol=34):
    """Flood-fill the backdrop from the image edges and make it transparent.
    The dark sprite outlines stop the fill, so sprite interiors stay intact."""
    def close(a, b):
        return abs(a[0] - b[0]) + abs(a[1] - b[1]) + abs(a[2] - b[2]) <= tol

    seen = bytearray(w * h)
    q = deque()
    for x in range(w):
        q.append((x, 0)); q.append((x, h - 1))
    for y in range(h):
        q.append((0, y)); q.append((w - 1, y))
    for x, y in q:
        seen[y * w + x] = 1
    while q:
        x, y = q.popleft()
        c = px[y][x]
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and close(c, px[ny][nx]):
                seen[ny * w + nx] = 1
                q.append((nx, ny))
    return [[(0, 0, 0, 0) if seen[y * w + x] else px[y][x] for x in range(w)] for y in range(h)]


def components(w, h, px, step=3, gap=2, min_cells=60):
    """Bounding boxes of separate opaque blobs (on a coarse grid, merging small gaps)."""
    gw, gh = w // step, h // step
    grid = [[px[y * step][x * step][3] > 128 for x in range(gw)] for y in range(gh)]
    seen = [[False] * gw for _ in range(gh)]
    boxes = []
    for sy in range(gh):
        for sx in range(gw):
            if not grid[sy][sx] or seen[sy][sx]:
                continue
            q = deque([(sx, sy)]); seen[sy][sx] = True
            x0 = x1 = sx; y0 = y1 = sy; n = 0
            while q:
                x, y = q.popleft(); n += 1
                x0, x1, y0, y1 = min(x0, x), max(x1, x), min(y0, y), max(y1, y)
                for dy in range(-gap, gap + 1):
                    for dx in range(-gap, gap + 1):
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < gw and 0 <= ny < gh and grid[ny][nx] and not seen[ny][nx]:
                            seen[ny][nx] = True; q.append((nx, ny))
            if n >= min_cells:
                boxes.append([x0 * step, y0 * step, (x1 + 1) * step, (y1 + 1) * step, n])
    boxes.sort(key=lambda b: (b[1] // 60, b[0]))
    return boxes


def analyze():
    for name in NAMES:
        w, h, px = load(name)
        boxes = components(w, h, px)
        cut = Layer(w, h)
        for y in range(h):
            for x in range(w):
                if px[y][x][3]:
                    cut.p[(x, y)] = px[y][x]
        write_png(os.path.join(CACHE, name + "-cutout.png"), cut)
        with open(os.path.join(CACHE, name + ".json"), "w") as f:
            json.dump({"w": w, "h": h, "boxes": boxes}, f)
        print(name, len(boxes), "blobs")


# ---------------------------------------------------------------------------
# Frame picks. Numbers are blob indexes from `analyze` (see boxes.html?name=...).
# Slots follow the app's layout:
#   0-3 idle | 4-7 skate | 8-11 trick | 12 jump | 13 happy | 14-15 sleep
#   16 hungry | 17 sleepy | 18 bored | 19 sad | 20 sick | 21 celebrate | 22 surprised | 23 fall
# A pick may be (index, {"fit": True}) to scale that frame on its own (used for
# a larger hero drawing), or (index, {"rect": [x0, y0, x1, y1]}) to take the
# biggest shape inside a rectangle of the mockup when drawings touch.
# Moods a mockup has no drawing for reuse a close match.
# ---------------------------------------------------------------------------
PICKS = {
    "mechanic":     [2, 3, 4, 3, 8, 9, 10, 11, 18, 15, 19, 8, 15, 22, 24, 24,
                     23, 24, 24, 24, 24, 20, 23, 23],
    "pip":          [0, 2, 3, 2, 4, 6, 7, 8, 12, 13, 15, 16, 5, 17, 33, 33,
                     26, 33, 28, 20, 29, 31, 19, (34, {"rect": [785, 440, 925, 512]})],
    "shredasaurus": [2, 3, 4, 5, 10, 11, 12, 13, 17, 18, 21, 20, 21, 24, 28, 28,
                     32, 33, 34, 26, 26, 36, 25, 35],
    "squeaks":      [5, 6, 2, 3, 7, 8, 9, 10, 25, 19, 20, 21, 20, (4, {"fit": True}), 2, 2,
                     2, 2, 3, 2, 2, (4, {"fit": True}), 20, 20],
    # Embers's sheet has idle, skating and jump rows plus a hero drawing, like Squeaks's.
    "embers":       [3, 4, 5, 6, 11, 12, 13, 14, 29, 30, 34, 35, 30, (7, {"fit": True}), 3, 3,
                     3, 4, 5, 3, 3, (7, {"fit": True}), 30, 34],
}
# Board skins: (mockup, blob index, rotate). Shredasaurus's decks stand upright.
BOARDS = {"lightning": ("pip", 50, False), "checker": ("pip", 51, False), "skull": ("pip", 52, False),
          "camo": ("pip", 53, False), "rainbow": ("pip", 54, False),
          "flame": ("shredasaurus", 37, True), "star": ("shredasaurus", 40, True)}
# How to spot each pet's deck in its frames: hue range (degrees), saturation and
# value ranges, and how far up from the bottom of the drawing to look (fraction of
# its height). Squeaks and Embers have no deck.
DECKS = {"pip": ((16, 42), (0.3, 0.7), (0.2, 0.95), 0.4),
         "shredasaurus": ((15, 34), (0.45, 0.78), (0.2, 0.8), 0.3),
         "mechanic": ((14, 42), (0.5, 0.82), (0.25, 1.0), 0.32)}
# Snacks for the mini-game (mockup, blob index, size).
SNACKS = {"acorn": ("squeaks", 1, 22)}

# Accessories from the Pip mockup's Accessories row (blob index -> file name).
ACCESSORIES = {38: "red-cap", 40: "sunglasses", 41: "headphones", 42: "crown",
               43: "beanie", 44: "wizard-hat", 45: "top-hat"}
LIFT = {9: 8, 10: 10, 12: 12}   # pixels of air under the board for trick/jump slots
SLEEP_SLOTS = (14, 15)
FW, FH = 128, 120               # output frame size
TARGET_H = 96                    # height of a standing (idle) sprite in the output


def largest_blob(px, box):
    """Pixels of the biggest connected opaque shape inside box (drops labels, sparkles, shadows)."""
    x0, y0, x1, y1 = box[:4]
    pad = 6
    x0, y0 = max(0, x0 - pad), max(0, y0 - pad)
    y1, x1 = min(len(px), y1 + pad), min(len(px[0]), x1 + pad)
    seen, best = set(), []
    for sy in range(y0, y1):
        for sx in range(x0, x1):
            if (sx, sy) in seen or px[sy][sx][3] < 110:
                continue
            blob, q = [], deque([(sx, sy)])
            seen.add((sx, sy))
            while q:
                x, y = q.popleft()
                blob.append((x, y))
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        nx, ny = x + dx, y + dy
                        if x0 <= nx < x1 and y0 <= ny < y1 and (nx, ny) not in seen and px[ny][nx][3] >= 110:
                            seen.add((nx, ny))
                            q.append((nx, ny))
            if len(blob) > len(best):
                best = blob
    return best


def crop(px, blob):
    xs = [x for x, _ in blob]
    ys = [y for _, y in blob]
    bx0, by0, bx1, by1 = min(xs), min(ys), max(xs) + 1, max(ys) + 1
    keep = set(blob)
    img = [[px[y][x] if (x, y) in keep else (0, 0, 0, 0) for x in range(bx0, bx1)] for y in range(by0, by1)]
    return img, bx1 - bx0, by1 - by0


def resample(img, w, h, s):
    """Scale an RGBA image by s: box-average when shrinking, bilinear when growing.
    Alpha is premultiplied while averaging, then snapped to fully on/off for crisp edges."""
    ow, oh = max(1, round(w * s)), max(1, round(h * s))
    out = [[(0, 0, 0, 0)] * ow for _ in range(oh)]
    for oy in range(oh):
        for ox in range(ow):
            if s < 1:
                sx0, sx1 = ox / s, (ox + 1) / s
                sy0, sy1 = oy / s, (oy + 1) / s
                pts = [(x, y) for y in range(int(sy0), min(h, int(sy1 + 0.999)))
                       for x in range(int(sx0), min(w, int(sx1 + 0.999)))]
            else:
                pts = [(min(w - 1, int((ox + 0.5) / s)), min(h - 1, int((oy + 0.5) / s)))]
            r = g = b = a = 0
            for x, y in pts:
                pr, pg, pb, pa = img[y][x]
                r += pr * pa; g += pg * pa; b += pb * pa; a += pa
            if not pts or a / len(pts) < 100:
                continue
            out[oy][ox] = (round(r / a), round(g / a), round(b / a), 255)
    return out, ow, oh


def zzz(frame, slot):
    """Little pixel Zzz for sleep frames (the mockup Z's are separate shapes and get dropped)."""
    ink, edge = (70, 110, 230, 255), (20, 30, 80, 255)
    sizes = [(FW - 30, 14, 7), (FW - 18, 2, 9)] if slot == 15 else [(FW - 30, 14, 7)]
    for zx, zy, n in sizes:
        pts = [(zx + i, zy) for i in range(n)] + [(zx + i, zy + n - 1) for i in range(n)] + \
              [(zx + n - 1 - i, zy + i) for i in range(n)]
        for x, y in pts:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if (x + dx, y + dy) not in pts:
                    frame.set(x + dx, y + dy, edge)
        for x, y in pts:
            frame.set(x, y, ink)


def build():
    anchors, scales_out, decks = {}, {}, {}
    for name in NAMES:
        w, h, px = load(name)
        with open(os.path.join(CACHE, name + ".json")) as f:
            boxes = json.load(f)["boxes"]
        cut = {}
        for pick in PICKS[name]:
            idx, opts = (pick if isinstance(pick, tuple) else (pick, {}))
            key = (idx, tuple(opts.get("rect", ())))
            if key not in cut:
                cut[key] = crop(px, largest_blob(px, opts.get("rect") or boxes[idx]))
        # One scale per character (from the idle frames) keeps every pose in proportion,
        # since each mockup draws all its frames at the same size.
        idle_hs = sorted(cut[(PICKS[name][i], ())][2] for i in range(4))
        scale = TARGET_H / idle_hs[len(idle_hs) // 2]
        scales = {i: scale for i in range(len(PICKS[name]))}
        sheet = Layer(FW * len(PICKS[name]), FH)
        for slot, pick in enumerate(PICKS[name]):
            idx, opts = (pick if isinstance(pick, tuple) else (pick, {}))
            img, iw, ih = cut[(idx, tuple(opts.get("rect", ())))]
            s = TARGET_H / ih if opts.get("fit") else scales[slot]
            s = min(s, (FH - 2 - LIFT.get(slot, 0)) / ih, (FW - 2) / iw)
            out, ow, oh = resample(img, iw, ih, s)
            # line the board up: centre on the bottom rows, wheels on the last row (minus any lift)
            bottom = [x for y in range(max(0, oh - 6), oh) for x in range(ow) if out[y][x][3]]
            cx = (min(bottom) + max(bottom)) / 2 if bottom else ow / 2
            ox = round(FW / 2 - cx)
            ox = max(0, min(FW - ow, ox))
            oy = FH - oh - LIFT.get(slot, 0)
            frame = Layer(FW, FH)
            for y in range(oh):
                for x in range(ow):
                    if out[y][x][3]:
                        frame.set(ox + x, oy + y, out[y][x])
            anchors.setdefault(name, []).append(head_anchor(frame, name))
            if name in DECKS:
                decks.setdefault(name, []).append(deck_runs(frame, DECKS[name]))
            if slot in SLEEP_SLOTS:
                zzz(frame, slot)
            sheet.paste(frame, dx=slot * FW)
        scales_out[name] = scale
        path = os.path.join(OUT_DIR, name + ".png")
        write_png(path, sheet)
        print("wrote", os.path.relpath(path), f"(scale {scale:.2f})")
    build_banana()
    build_accessories(scales_out["pip"])
    build_boards()
    build_snacks()
    path = os.path.join(HERE, "..", "..", "src", "sprite-data.js")
    with open(path, "w") as f:
        f.write("// Generated by tools/sprites/extract.py. Per frame: [head centre x, head top y, head width].\n")
        f.write("window.SPRITE_ANCHORS = " + json.dumps(anchors, separators=(",", ":")) + ";\n")
        f.write("// Deck pixels per frame, as rows of [y, x0, x1) runs, for painting board skins.\n")
        f.write("window.SPRITE_DECKS = " + json.dumps(decks, separators=(",", ":")) + ";\n")
    print("wrote", os.path.relpath(path))


# Characters whose head isn't the highest point (Squeaks's tail curls above it):
# only look at the right-hand part of the drawing (they face right).
HEAD_FROM_RIGHT = {"squeaks": 0.52, "embers": 0.5}


def head_anchor(frame, name):
    """Where the top of the head is in a frame, so accessories can sit on it."""
    pts = list(frame.p)
    if name in HEAD_FROM_RIGHT:
        xs = [x for x, _ in pts]
        cut = min(xs) + (max(xs) - min(xs)) * HEAD_FROM_RIGHT[name]
        pts = [(x, y) for x, y in pts if x >= cut]
    top = min(y for _, y in pts)
    top_xs = [x for (x, y) in pts if y <= top + 10]
    band = [x for (x, y) in pts if top + 8 <= y <= top + 18]
    return [round(sum(top_xs) / len(top_xs)), top, max(band) - min(band) if band else 40]


def deck_runs(frame, spec):
    """Rows of deck pixels in a frame, found by colour in the lower part of the drawing."""
    (h0, h1), (s0, s1), (v0, v1), band = spec
    ys = [y for (_, y) in frame.p]
    top, bottom = min(ys), max(ys)
    limit = bottom - (bottom - top) * band
    hits = set()
    for (x, y), (r, g, b, a) in frame.p.items():
        if y < limit or not a:
            continue
        h, sat, val = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
        if h0 <= h * 360 <= h1 and s0 <= sat <= s1 and v0 <= val <= v1:
            hits.add((x, y))
    runs = []
    for y in sorted({y for _, y in hits}):
        xs = sorted(x for x, yy in hits if yy == y)
        start = xs[0]
        for i, x in enumerate(xs):
            last = i == len(xs) - 1
            if last or xs[i + 1] != x + 1:
                runs.append([y, start, x + 1])
                if not last:
                    start = xs[i + 1]
    return runs


def cut_scaled(name, idx, width=None, height=None, rotate=False):
    """A mockup drawing as a Layer, scaled to a width or height (optionally turned on its side)."""
    w, h, px = load(name)
    with open(os.path.join(CACHE, name + ".json")) as f:
        boxes = json.load(f)["boxes"]
    img, iw, ih = crop(px, largest_blob(px, boxes[idx]))
    if rotate:   # quarter turn clockwise
        img = [[img[ih - 1 - x][y] for x in range(ih)] for y in range(iw)]
        iw, ih = ih, iw
    s = width / iw if width else height / ih
    out, ow, oh = resample(img, iw, ih, s)
    L = Layer(ow, oh)
    for y in range(oh):
        for x in range(ow):
            if out[y][x][3]:
                L.set(x, y, out[y][x])
    return L


def build_boards():
    os.makedirs(os.path.join(OUT_DIR, "boards"), exist_ok=True)
    for bid, (name, idx, rotate) in BOARDS.items():
        write_png(os.path.join(OUT_DIR, "boards", bid + ".png"), cut_scaled(name, idx, width=48, rotate=rotate))
    print("wrote", len(BOARDS), "boards")


def build_snacks():
    for sid, (name, idx, size) in SNACKS.items():
        write_png(os.path.join(OUT_DIR, sid + ".png"), cut_scaled(name, idx, height=size))
    print("wrote", len(SNACKS), "snacks")


def build_accessories(scale):
    """Cut each accessory out of the Pip mockup at Pip's sprite scale."""
    w, h, px = load("pip")
    with open(os.path.join(CACHE, "pip.json")) as f:
        boxes = json.load(f)["boxes"]
    os.makedirs(os.path.join(OUT_DIR, "accessories"), exist_ok=True)
    for idx, fname in ACCESSORIES.items():
        img, iw, ih = crop(px, largest_blob(px, boxes[idx]))
        out, ow, oh = resample(img, iw, ih, scale)
        L = Layer(ow, oh)
        for y in range(oh):
            for x in range(ow):
                if out[y][x][3]:
                    L.set(x, y, out[y][x])
        path = os.path.join(OUT_DIR, "accessories", fname + ".png")
        write_png(path, L)
    print("wrote", len(ACCESSORIES), "accessories")


def build_banana(size=36):
    """The banana from the Squeaks mockup, scaled into a size x size image."""
    w, h, px = load("squeaks")
    with open(os.path.join(CACHE, "squeaks.json")) as f:
        boxes = json.load(f)["boxes"]
    img, iw, ih = crop(px, largest_blob(px, boxes[24]))
    out, ow, oh = resample(img, iw, ih, (size - 2) / max(iw, ih))
    L = Layer(size, size)
    ox, oy = (size - ow) // 2, (size - oh) // 2
    for y in range(oh):
        for x in range(ow):
            r, g, b, a = out[y][x]
            if a and not (r > 215 and g > 215 and b > 215):   # drop the white motion streak
                L.set(ox + x, oy + y, out[y][x])
    path = os.path.join(OUT_DIR, "banana.png")
    write_png(path, L)
    print("wrote", os.path.relpath(path))


if __name__ == "__main__":
    {"analyze": analyze, "build": build}[sys.argv[1]]()
