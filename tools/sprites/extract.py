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
    # Pip's and Shredasaurus's second sheets: idle, skate and jump rows plus a hero
    # drawing (no mood poses, so moods reuse idle frames; wipeouts tumble a jump frame).
    "pip":          [3, 4, 5, 6, 12, 13, 14, 15, 33, 30, 31, 34, 31, (10, {"fit": True}), 3, 3,
                     7, 8, 9, 4, 5, (10, {"fit": True}), 33, 30],
    "shredasaurus": [2, 3, 4, 5, 10, 11, 12, 13, 28, 24, 25, 29, 25, (8, {"fit": True}), 2, 2,
                     6, 7, 3, 4, 5, (8, {"fit": True}), 28, 24],
    "squeaks":      [5, 6, 2, 3, 7, 8, 9, 10, 25, 19, 20, 21, 20, (4, {"fit": True}), 2, 2,
                     2, 2, 3, 2, 2, (4, {"fit": True}), 20, 20],
    # Embers's sheet has idle, skating and jump rows plus a hero drawing, like Squeaks's.
    "embers":       [3, 4, 5, 6, 11, 12, 13, 14, 29, 30, 34, 35, 30, (7, {"fit": True}), 3, 3,
                     3, 4, 5, 3, 3, (7, {"fit": True}), 30, 34],
}
# Board skins: (mockup, blob index, rotate). Shredasaurus's decks stand upright.
# These come from the first Pip and Shredasaurus sheets (the "-v1" mockups).
BOARDS = {"lightning": ("pip-v1", 50, False), "checker": ("pip-v1", 51, False), "skull": ("pip-v1", 52, False),
          "camo": ("pip-v1", 53, False), "rainbow": ("pip-v1", 54, False),
          "flame": ("shredasaurus-v1", 37, True), "star": ("shredasaurus-v1", 40, True)}
# How to spot each pet's deck in its frames: hue range (degrees), saturation and
# value ranges, and how far up from the bottom of the drawing to look (fraction of
# its height). Squeaks and Embers have no deck.
# A hue range that runs past 360 wraps around (reds sit on both sides of 0).
DECKS = {"pip": ((195, 228), (0.45, 0.95), (0.5, 1.0), 0.3),
         "shredasaurus": ((345, 375), (0.5, 0.95), (0.45, 1.0), 0.28),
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
    anchors, scales_out, decks, bodies, bare_anchors = {}, {}, {}, {}, {}
    for name in NAMES:
        w, h, px = load(name)
        with open(os.path.join(CACHE, name + ".json")) as f:
            boxes = json.load(f)["boxes"]
        cut = {}
        for pick in PICKS[name]:
            idx, opts = (pick if isinstance(pick, tuple) else (pick, {}))
            key = (idx, tuple(opts.get("rect", ())))
            if key not in cut:
                blob = largest_blob(px, opts.get("rect") or boxes[idx])
                if name in SHADOWED:
                    blob = drop_shadow(px, blob)
                cut[key] = crop(px, blob)
        # One scale per character (from the idle frames) keeps every pose in proportion,
        # since each mockup draws all its frames at the same size.
        idle_hs = sorted(cut[(PICKS[name][i], ())][2] for i in range(4))
        scale = TARGET_H / idle_hs[len(idle_hs) // 2]
        scales = {i: scale for i in range(len(PICKS[name]))}
        sheet = Layer(FW * len(PICKS[name]), FH)
        bare_sheet = Layer(FW * len(PICKS[name]), FH) if name in CAPS else None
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
            bodies.setdefault(name, []).append(body_anchor(frame, name, DECKS.get(name)))
            if name in DECKS:
                decks.setdefault(name, []).append(deck_runs(frame, DECKS[name]))
            if bare_sheet:
                bare = bare_head(frame, name, anchors[name][-1])
                bare_anchors.setdefault(name, []).append(head_anchor(bare, name))
            if slot in SLEEP_SLOTS:
                zzz(frame, slot)
                if bare_sheet:
                    zzz(bare, slot)
            sheet.paste(frame, dx=slot * FW)
            if bare_sheet:
                bare_sheet.paste(bare, dx=slot * FW)
        scales_out[name] = scale
        path = os.path.join(OUT_DIR, name + ".png")
        write_png(path, sheet)
        if bare_sheet:
            write_png(os.path.join(OUT_DIR, name + "-bare.png"), bare_sheet)
        print("wrote", os.path.relpath(path), f"(scale {scale:.2f})")
    build_banana()
    build_items()
    build_boards()
    build_snacks()
    path = os.path.join(HERE, "..", "..", "src", "sprite-data.js")
    with open(path, "w") as f:
        f.write("// Generated by tools/sprites/extract.py. Per frame: [head centre x, head top y, head width].\n")
        f.write("window.SPRITE_ANCHORS = " + json.dumps(anchors, separators=(",", ":")) + ";\n")
        f.write("// Head anchors for the bare-head sheets (cap removed), used while a hat is on.\n")
        f.write("window.SPRITE_BARE_ANCHORS = " + json.dumps(bare_anchors, separators=(",", ":")) + ";\n")
        f.write("// Per frame: [neck x, neck y, back x, front x, base y] (base = top of the deck, or the feet).\n")
        f.write("window.SPRITE_BODIES = " + json.dumps(bodies, separators=(",", ":")) + ";\n")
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


# Sheets that draw a soft periwinkle shadow under the board; the app draws its own.
SHADOWED = {"pip", "shredasaurus"}


def drop_shadow(px, blob, band=0.18):
    """Remove pale blue shadow pixels from the bottom of a drawing."""
    ys = [y for _, y in blob]
    top, bottom = min(ys), max(ys)
    limit = bottom - (bottom - top) * band
    keep = []
    for x, y in blob:
        if y >= limit:
            r, g, b, _ = px[y][x]
            h, sat, val = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if 195 <= h * 360 <= 235 and 0.18 <= sat <= 0.42 and val >= 0.72:
                continue
        keep.append((x, y))
    return keep


# Pets drawn wearing a cap. When a Closet hat is on, the app swaps to a "bare" copy of
# each frame: the cap (and its brim) is cut away and the top of the head redrawn as a
# dome in the pet's colours, so the hat sits on the head instead of on the cap.
#   cut:   how far down from the top of the cap it ends over the face (head widths)
#   brim:  how far below the cut the brim can hang at the sides (head widths)
#   cap:   colour test (hue range, min saturation, min value) for cap pixels that hang
#          lower than the cut (Pip's backwards brim); None = cut by position only
#   fill, outline: colours for the redrawn dome; dome = its height / half-width
CAPS = {
    "pip": {"cut": 0.44, "brim": 0.5, "cap": [((195, 235), 0.45, 0.55)],
            "fill": (58, 60, 98, 255), "light": (76, 80, 122, 255), "outline": (6, 12, 44, 255), "dome": 0.78},
    "shredasaurus": {"cut": 0.38, "brim": 0.3, "cap": [((340, 380), 0.45, 0.5), ((0, 360), -1, 0.86, 0.16)],
                     "fill": (150, 184, 74, 255), "light": (172, 198, 82, 255), "outline": (8, 16, 46, 255), "dome": 0.6},
    "mechanic": {"cut": 0.36, "brim": 0.22, "cap": None,
                 "fill": (62, 40, 30, 255), "light": (88, 60, 46, 255), "outline": (10, 6, 6, 255), "dome": 0.62},
}


def is_cap(c, tests):
    r, g, b, _ = c
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    deg = h * 360
    for t in tests:
        (h0, h1), smin, vmin = t[:3]
        smax = t[3] if len(t) > 3 else 1
        if (h0 <= deg <= h1 or h0 <= deg + 360 <= h1) and smin <= s <= smax and v >= vmin:
            return True
    return False


def is_dark(c):
    return max(c[:3]) < 70


def bare_head(frame, name, anchor):
    """A copy of frame with the cap cut away and a plain dome of head drawn in its place."""
    spec = CAPS[name]
    hx, top, hw = anchor
    cut = round(top + hw * spec["cut"])
    brim = round(cut + hw * spec["brim"])
    x0, x1 = hx - hw, hx + hw
    out = Layer(frame.w, frame.h)
    out.p = dict(frame.p)
    # 1. everything above the cut, across the head
    for (x, y) in list(out.p):
        if y < cut and x0 <= x <= x1:
            del out.p[(x, y)]
    # 2. cap-coloured pixels hanging lower (a backwards brim), plus their outline
    if spec["cap"]:
        capped = {(x, y) for (x, y), c in out.p.items()
                  if cut <= y < brim and x0 <= x <= x1 and is_cap(c, spec["cap"])}
        for _ in range(2):   # grow into the cap's dark outline
            capped |= {(x + dx, y + dy) for x, y in capped for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
                       if (x + dx, y + dy) in out.p and is_dark(out.p[(x + dx, y + dy)])}
        for q in capped:
            out.p.pop(q, None)
    # 3. a brim sticking out past the face: drop anything just under the cut that lies
    #    outside the face's span a few rows lower
    probe = min(brim, cut + 6)
    row = sorted(x for (x, y) in out.p if y == probe and x0 <= x <= x1)
    if row:
        # the run that contains (or is nearest) the head centre
        runs, start = [], row[0]
        for i, x in enumerate(row):
            if i == len(row) - 1 or row[i + 1] != x + 1:
                runs.append((start, x)); start = row[i + 1] if i < len(row) - 1 else x
        a, b = min(runs, key=lambda r: 0 if r[0] <= hx <= r[1] else min(abs(r[0] - hx), abs(r[1] - hx)))
        for (x, y) in list(out.p):
            if cut <= y < probe and (x < a - 1 or x > b + 1) and x0 <= x <= x1:
                del out.p[(x, y)]
    # 4. drop stray specks left behind (tiny islands near the cut)
    seen = set()
    for q in [q for q in out.p if q[1] < brim and x0 <= q[0] <= x1]:
        if q in seen:
            continue
        comp, stack = [], [q]
        seen.add(q)
        while stack:
            x, y = stack.pop(); comp.append((x, y))
            for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if n in out.p and n not in seen:
                    seen.add(n); stack.append(n)
        if len(comp) < 25:
            for c in comp:
                del out.p[c]
    # 5. the dome: as wide as the head's top row, outlined, lit from the top-left
    top_row = sorted(x for (x, y) in out.p if y == cut and x0 <= x <= x1)
    if not top_row:
        return out
    near = [x for x in top_row if abs(x - hx) <= hw * 0.7] or top_row
    a, b = min(near), max(near)
    cx, rx = (a + b + 1) / 2, (b - a + 1) / 2
    ry = max(4, rx * spec["dome"])
    inside = lambda x, y: ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cut) / ry) ** 2 <= 1
    for y in range(int(cut - ry) - 1, cut + 1):
        for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
            if not inside(x, y) or (y == cut and (x, y) in frame.p and (x, y) in out.p):
                continue
            edge = any(not inside(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, -1)))
            lit = ((x - cx + rx * 0.35) / rx) ** 2 + ((y - cut + ry * 0.6) / ry) ** 2 < 0.18
            out.set(x, y, spec["outline"] if edge else spec["light"] if lit else spec["fill"])
    return out


# Where the neck sits, as a fraction of the way from the top of the head down to the
# deck (or feet). Tuned by eye per character.
NECK = {"pip": 0.47, "shredasaurus": 0.47, "mechanic": 0.56, "squeaks": 0.42, "embers": 0.42}


def body_anchor(frame, name, deck_spec):
    """Neck and back positions in a frame, so scarves, capes and packs can attach."""
    pts = list(frame.p)
    if name in HEAD_FROM_RIGHT:
        xs = [x for x, _ in pts]
        cut = min(xs) + (max(xs) - min(xs)) * HEAD_FROM_RIGHT[name] * 0.8
        pts = [(x, y) for x, y in pts if x >= cut]
    top = min(y for _, y in pts)
    base = max(y for _, y in pts)
    if deck_spec:
        runs = deck_runs(frame, deck_spec)
        if runs:
            base = min(y for y, _, _ in runs)
    neck_y = round(top + (base - top) * NECK.get(name, 0.45))
    row = [x for x, y in pts if y == neck_y] or [x for x, _ in pts]
    body_row = [x for x, y in pts if neck_y + 4 <= y <= neck_y + 10] or row
    return [round((min(row) + max(row)) / 2), neck_y, min(body_row), max(body_row), base]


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
        deg = h * 360
        if (h0 <= deg <= h1 or h0 <= deg + 360 <= h1) and s0 <= sat <= s1 and v0 <= val <= v1:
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


# Items from the accessories sheet: blob index -> file name. A tuple adds a sub-rect
# (fractions of the blob's box) for blobs that hold several items, or extra blobs to
# merge in (the headset's mic, the second sparkle).
ITEMS = {
    # hats
    3: "red-cap", 4: "blue-cap", 5: "crown", 1: "wizard-hat", 6: "beanie", 7: "viking",
    8: "cowboy", 9: "trapper", 10: "party-hat", 46: "top-hat", 48: "ninja-band",
    # face
    21: "sunglasses", 22: "pixel-shades", 23: "3d-glasses", 24: "goggles",
    25: "heart-glasses", 26: "shutter-shades", 16: "monocle",
    # neck
    11: "bandana-blue", 12: "bandana-red", 13: "bandana-purple", 14: "bandana-green",
    17: "scarf-stripe", 18: "scarf-blue", 19: "scarf-green", 20: "scarf-purple",
    54: "bow-tie", 47: "medal",
    # back
    32: "pack-brown", 33: "pack-star", 34: "pack-green", 35: "pack-medic", 36: "pack-skull",
    (37, (0, 1 / 3)): "cape-red", (37, (1 / 3, 2 / 3)): "cape-blue",
    (37, (2 / 3, 1)): "cape-purple", 38: "cape-black",
    39: "wings-angel", 40: "wings-bat", 30: "wings-gold", 31: "wings-fairy",
    # ears and pins
    43: "headphones", (44, 59): "headset", 53: "flower", 45: "holly",
    # effects
    49: "flame-blue", 50: "flame-pink", (51, 56): "sparkles", 57: "halo", 58: "wind",
    52: "trail", 55: "star", 68: "bubble", 69: "bubbles", 70: "snow", 71: "fire",
    72: "zap", 73: "rainbow",
    # rides
    62: "ride-skate", 63: "ride-hotdog", 64: "ride-rocket", 65: "ride-hover",
    66: "ride-cloud", 67: "ride-log",
}
ITEM_SCALE = 0.75    # items are drawn smaller in the app; this keeps detail for the Closet


def split_row(px, box, n, i):
    """The i-th of n items drawn side by side in one blob: cut at the emptiest
    columns near each even split, where the drawings only touch at their outlines."""
    x0, y0, x1, y1 = box[:4]
    counts = [sum(1 for y in range(y0, y1) if px[y][x][3] >= 110) for x in range(x0, x1)]
    cuts = [x0]
    for k in range(1, n):
        guess = (x1 - x0) * k // n
        lo, hi = guess - (x1 - x0) // (3 * n), guess + (x1 - x0) // (3 * n)
        cuts.append(x0 + min(range(lo, hi), key=lambda c: counts[c]))
    cuts.append(x1)
    return [cuts[i], y0, cuts[i + 1], y1]


def blob_in(px, box):
    """Largest connected shape strictly inside box."""
    x0, y0, x1, y1 = box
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
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if x0 <= nx < x1 and y0 <= ny < y1 and (nx, ny) not in seen and px[ny][nx][3] >= 110:
                        seen.add((nx, ny))
                        q.append((nx, ny))
            if len(blob) > len(best):
                best = blob
    return best


def build_items():
    """Cut every item out of the accessories sheet (reference/accessories-mockup.webp)."""
    w, h, px = load("accessories")
    boxes = components(w, h, px)
    folder = os.path.join(OUT_DIR, "items")
    os.makedirs(folder, exist_ok=True)
    for key, fname in ITEMS.items():
        if isinstance(key, int):
            blob = largest_blob(px, boxes[key])
        elif isinstance(key[1], int):    # merge two blobs (item + detached bit)
            blob = largest_blob(px, boxes[key[0]]) + largest_blob(px, boxes[key[1]])
        else:                             # one of several items drawn touching in a row
            sub = split_row(px, boxes[key[0]], round(1 / (key[1][1] - key[1][0])), round(key[1][0] / (key[1][1] - key[1][0])))
            blob = blob_in(px, sub)
        img, iw, ih = crop(px, blob)
        out, ow, oh = resample(img, iw, ih, ITEM_SCALE)
        L = Layer(ow, oh)
        for y in range(oh):
            for x in range(ow):
                if out[y][x][3]:
                    L.set(x, y, out[y][x])
        write_png(os.path.join(folder, fname + ".png"), L)
    print("wrote", len(ITEMS), "items")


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
