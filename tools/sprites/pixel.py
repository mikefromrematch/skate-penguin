"""Tiny pixel-art toolkit (no dependencies): layers, shapes, outlines and PNG output."""
import struct
import zlib


def rgba(hex_color, alpha=255):
    h = hex_color.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), alpha)


class Layer:
    """A sparse grid of pixels. Colors may be given as '#rrggbb' strings."""

    def __init__(self, w, h):
        self.w, self.h, self.p = w, h, {}

    def set(self, x, y, c):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h:
            self.p[(x, y)] = rgba(c) if isinstance(c, str) else c

    def has(self, x, y):
        return (int(x), int(y)) in self.p

    def rect(self, x0, y0, x1, y1, c):
        for y in range(int(y0), int(y1) + 1):
            for x in range(int(x0), int(x1) + 1):
                self.set(x, y, c)

    def pixels(self, coords, c):
        for x, y in coords:
            self.set(x, y, c)

    @staticmethod
    def _inside(cx, cy, rx, ry, x, y):
        return ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1

    def ellipse(self, cx, cy, rx, ry, c, clip=None):
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                if self._inside(cx, cy, rx, ry, x, y) and (clip is None or clip(x, y)):
                    self.set(x, y, c)

    def blob(self, cx, cy, rx, ry, base, shade=None, light=None, clip=None):
        """Filled ellipse lit from the top-left: shaded bottom-right rim plus a highlight."""
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                if not self._inside(cx, cy, rx, ry, x, y) or (clip and not clip(x, y)):
                    continue
                c = base
                if shade and not self._inside(cx - 1, cy - 1.3, rx, ry, x, y):
                    c = shade
                if light and self._inside(cx - rx * 0.38, cy - ry * 0.45, rx * 0.32, ry * 0.26, x, y):
                    c = light
                self.set(x, y, c)

    def line(self, x0, y0, x1, y1, c, width=1):
        x0, y0, x1, y1 = int(x0), int(y0), int(x1), int(y1)
        dx, dy = abs(x1 - x0), -abs(y1 - y0)
        sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
        err = dx + dy
        while True:
            self.set(x0, y0, c)
            if width > 1:
                self.set(x0 + 1, y0, c)
                self.set(x0, y0 + 1, c)
            if x0 == x1 and y0 == y1:
                break
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x0 += sx
            if e2 <= dx:
                err += dx
                y0 += sy

    def outline(self, c):
        """Add a 1px outline around every filled pixel (4-neighbour)."""
        edge = set()
        for (x, y) in self.p:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if (x + dx, y + dy) not in self.p:
                    edge.add((x + dx, y + dy))
        for x, y in edge:
            self.set(x, y, c)
        return self

    def paste(self, other, dx=0, dy=0):
        for (x, y), c in other.p.items():
            self.set(x + dx, y + dy, c)
        return self


def write_png(path, layer):
    raw = bytearray()
    for y in range(layer.h):
        raw.append(0)
        for x in range(layer.w):
            raw.extend(layer.p.get((x, y), (0, 0, 0, 0)))

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", layer.w, layer.h, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
    png += chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)
