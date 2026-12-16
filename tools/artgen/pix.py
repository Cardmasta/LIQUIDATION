"""LIQUIDATION pixel-art kit: a tiny layer canvas with primitives, outlines and scene backdrops.
Canvas is 64x48 (4:3), exported as PNG and scaled up nearest-neighbor in the game."""
import random, math
from PIL import Image

W, H = 64, 48
OUT = (8, 8, 10)


def hx(s):
    s = s.lstrip('#'); return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))


def shade(c, f):
    c = hx(c) if isinstance(c, str) else c
    if f >= 1: return tuple(min(255, int(v + (255 - v) * (f - 1))) for v in c)
    return tuple(int(v * f) for v in c)


def mix(a, b, t):
    a = hx(a) if isinstance(a, str) else a; b = hx(b) if isinstance(b, str) else b
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


class Layer:
    def __init__(self, w=W, h=H):
        self.w, self.h = w, h
        self.px = [[None] * w for _ in range(h)]

    def set(self, x, y, c):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h and c is not None:
            self.px[y][x] = hx(c) if isinstance(c, str) else c

    def get(self, x, y):
        if 0 <= x < self.w and 0 <= y < self.h: return self.px[y][x]
        return None

    def rect(self, x, y, w, h, c):
        for j in range(int(h)):
            for i in range(int(w)): self.set(x + i, y + j, c)

    def hline(self, x0, x1, y, c):
        for x in range(int(x0), int(x1) + 1): self.set(x, y, c)

    def vline(self, x, y0, y1, c):
        for y in range(int(y0), int(y1) + 1): self.set(x, y, c)

    def line(self, x0, y0, x1, y1, c):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) or 1
        for i in range(n + 1):
            self.set(round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n), c)

    def ellipse(self, cx, cy, rx, ry, c, shadec=None, light=None):
        for y in range(int(cy - ry - 1), int(cy + ry + 2)):
            for x in range(int(cx - rx - 1), int(cx + rx + 2)):
                dx, dy = (x + .5 - cx) / max(rx, .5), (y + .5 - cy) / max(ry, .5)
                d = dx * dx + dy * dy
                if d <= 1:
                    col = c
                    if shadec and dx + dy * .4 > .35: col = shadec
                    if light and dx + dy < -.75: col = light
                    self.set(x, y, col)

    def circle(self, cx, cy, r, c, shadec=None, light=None):
        self.ellipse(cx, cy, r, r, c, shadec, light)

    def trap(self, x, y, wtop, wbot, h, c, shadec=None, light=None):
        """trapezoid centered on x, from y down h rows"""
        for j in range(int(h)):
            ww = wtop + (wbot - wtop) * j / max(1, h - 1)
            x0, x1 = round(x - ww / 2), round(x + ww / 2) - 1
            for i in range(x0, x1 + 1):
                col = c
                if shadec and i >= x1 - max(1, int(ww * .22)): col = shadec
                if light and i <= x0 + max(0, int(ww * .12)): col = light
                self.set(i, y + j, col)

    def sprite(self, x, y, rows, pal):
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch in pal and pal[ch] is not None: self.set(x + i, y + j, pal[ch])

    def outline(self, c=OUT):
        add = []
        for y in range(self.h):
            for x in range(self.w):
                if self.px[y][x] is None and any(self.get(x + dx, y + dy) is not None for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    add.append((x, y))
        for x, y in add: self.set(x, y, c)
        return self

    def paste(self, other, ox=0, oy=0):
        for y in range(other.h):
            for x in range(other.w):
                c = other.px[y][x]
                if c is not None: self.set(x + ox, y + oy, c)

    def glow(self, cx, cy, r, c, strength=.35):
        """dithered soft light onto existing background pixels"""
        for y in range(self.h):
            for x in range(self.w):
                d = math.hypot(x - cx, (y - cy) * 1.2) / r
                if d < 1 and self.px[y][x] is not None:
                    t = (1 - d) * strength
                    if (x + y) % 2 == 0 or t > .2: self.px[y][x] = mix(self.px[y][x], c, t)

    def image(self, scale=1):
        im = Image.new('RGB', (self.w, self.h), (0, 0, 0))
        for y in range(self.h):
            for x in range(self.w):
                if self.px[y][x] is not None: im.putpixel((x, y), self.px[y][x])
        return im.resize((self.w * scale, self.h * scale), Image.NEAREST) if scale > 1 else im


# ---------------------------------------------------------------- backdrops
def bg(kind, rnd, accent='#39ff7a'):
    L = Layer()
    R = rnd
    if kind == 'casino':
        L.rect(0, 0, W, 34, '#2a0710')
        for y in range(0, 34, 6):
            for x in range((y // 6) % 2 * 4, W, 8): L.set(x, y + 2, '#4a1220'); L.set(x + 1, y + 3, '#4a1220')
        L.rect(0, 4, W, 3, '#120306')
        for x in range(2, W, 4): L.set(x, 5, '#ffd36b' if (x // 4) % 2 else '#ff3b5c')
        for sx in (2, 52):
            L.rect(sx, 14, 10, 20, '#5a1a28'); L.rect(sx + 2, 17, 6, 5, '#120306')
            for k in range(3): L.set(sx + 3 + k * 2 - 1, 19, ['#ffd36b', '#39ff7a', '#ff3b5c'][k])
            L.rect(sx, 12, 10, 2, '#e8b64a')
        L.rect(0, 34, W, 14, '#4a0a16')
        for y in range(34, 48):
            for x in range(W):
                if (x * 3 + y * 5) % 11 == 0: L.set(x, y, '#7a1626')
                elif (x + y * 2) % 13 == 0: L.set(x, y, '#2a0610')
        L.hline(0, W - 1, 34, '#e8b64a')
    elif kind == 'office':
        L.rect(0, 0, W, 48, '#0b1626')
        for wx in range(4, W - 4, 14):
            L.rect(wx, 6, 12, 22, '#0f2238')
            L.rect(wx, 6, 12, 1, '#1d3a5a'); L.rect(wx + 6, 6, 1, 22, '#1d3a5a')
            for k in range(6):
                L.set(wx + R.randint(1, 10), R.randint(9, 26), R.choice(['#ffd36b', '#8fd3ff', '#fff2b0']))
            for bx in range(wx + 1, wx + 11, 3): L.rect(bx, 28 - R.randint(4, 12), 2, 30, '#08101c')
            L.rect(wx, 6, 12, 22, None)
        L.rect(0, 36, W, 12, '#1a2433'); L.hline(0, W - 1, 36, '#3a5070')
    elif kind == 'street':
        L.rect(0, 0, W, 48, '#12071f')
        for x in range(0, W, 9):
            h = R.randint(14, 30); L.rect(x, 34 - h, 8, h, '#1c0f2e')
            for k in range(4): L.set(x + R.randint(1, 6), 34 - R.randint(2, h - 1), R.choice(['#ff3bd0', '#3bf0ff', '#ffd36b']))
        L.rect(6, 10, 10, 3, '#ff3bd0'); L.rect(46, 14, 12, 3, '#3bf0ff')
        L.rect(0, 34, W, 14, '#0d0a16')
        for k in range(10):
            x = R.randint(0, W - 1); L.vline(x, 36, 47, mix('#0d0a16', R.choice(['#ff3bd0', '#3bf0ff']), .35))
        for k in range(22):
            x, y = R.randint(0, W - 1), R.randint(0, 40); L.set(x, y, '#3a3a6a'); L.set(x, y + 1, '#2a2a4a')
    elif kind == 'dock':
        L.rect(0, 0, W, 48, '#0a1a1e')
        L.line(48, 0, 60, 18, '#3a4a4a'); L.hline(36, 63, 2, '#3a4a4a'); L.vline(40, 2, 10, '#2a3a3a')
        cols = ['#b3122e', '#1c6a8a', '#d98a1c', '#2a7a3a', '#6a6a7a']
        for row, y in enumerate((30, 23)):
            for x in range(-4 + row * 6, W, 15):
                c = R.choice(cols); L.rect(x, y, 14, 7, c)
                for rx in range(x + 1, x + 14, 2): L.vline(rx, y + 1, y + 5, shade(c, .7))
        L.rect(0, 37, W, 11, '#08262e')
        for k in range(16): L.hline(R.randint(0, 56), R.randint(0, 56) + 6, R.randint(39, 47), '#145060')
    elif kind == 'lab':
        L.rect(0, 0, W, 48, '#06160e')
        for tx in (3, 13, 46, 56):
            L.rect(tx, 8, 6, 26, '#0c2a1c'); L.rect(tx + 1, 12, 4, 21, '#1f8a4a')
            for k in range(5): L.set(tx + R.randint(1, 4), R.randint(13, 31), '#8affb6')
            L.rect(tx, 6, 6, 2, '#5a6a6a'); L.rect(tx, 34, 6, 2, '#5a6a6a')
        L.rect(0, 36, W, 12, '#0c1c14')
        for x in range(0, W, 6): L.vline(x, 36, 47, '#14301f')
        L.hline(0, W - 1, 36, '#2a5a3a')
    elif kind == 'mine':
        L.rect(0, 0, W, 48, '#1a0f08')
        for k in range(120):
            x, y = R.randint(0, W - 1), R.randint(0, 47); L.set(x, y, R.choice(['#2a1a0e', '#24160c', '#3a2414']))
        for k in range(10):
            x, y = R.randint(0, W - 2), R.randint(0, 34); L.set(x, y, '#ffb52e'); L.set(x + 1, y, '#ffe39a')
        L.rect(4, 0, 3, 40, '#4a2a10'); L.rect(57, 0, 3, 40, '#4a2a10'); L.rect(4, 4, 56, 3, '#4a2a10')
        L.rect(0, 40, W, 8, '#2a1a0e'); L.hline(0, W - 1, 40, '#5a3a1a')
    elif kind == 'server':
        L.rect(0, 0, W, 48, '#07060f')
        for x in range(1, W, 11):
            L.rect(x, 4, 9, 34, '#12101f'); L.rect(x, 4, 9, 1, '#2a2440')
            for y in range(7, 36, 3):
                L.hline(x + 1, x + 7, y, '#1c1830')
                if R.random() < .7: L.set(x + R.randint(1, 7), y, R.choice(['#39ff7a', '#b77bff', '#3bf0ff', '#ff3b5c']))
        L.rect(0, 38, W, 10, '#0c0a18')
        for x in range(0, W, 8): L.vline(x, 38, 47, '#181430')
    elif kind == 'corridor':
        L.rect(0, 0, W, 48, '#161a20')
        for x in range(0, W, 16):
            L.rect(x, 2, 15, 33, '#1e242c'); L.rect(x + 2, 4, 11, 4, '#262e38')
        L.rect(0, 0, W, 2, '#8fd3ff')
        L.rect(0, 36, W, 12, '#101318')
        for x in range(0, W, 4): L.rect(x, 36, 2, 2, '#e8b64a')
        L.hline(0, W - 1, 38, '#2a3038')
    elif kind == 'space':
        L.rect(0, 0, W, 48, '#03040a')
        for k in range(50): L.set(R.randint(0, W - 1), R.randint(0, 47), R.choice(['#ffffff', '#8fd3ff', '#5a5a7a', '#b77bff']))
        cx, cy = R.choice([(52, 10), (10, 12)])
        L.circle(cx, cy, 8, '#2a4a8a', '#16264a', '#5a8ad9')
        L.glow(32, 24, 30, '#5a2a8a', .25)
        L.rect(0, 40, W, 8, '#0c0e18'); L.hline(0, W - 1, 40, '#3a4058')
    elif kind == 'factory':
        L.rect(0, 0, W, 48, '#1a0c06')
        L.rect(0, 6, W, 3, '#3a2a20'); L.rect(0, 14, W, 2, '#3a2a20')
        for x in (8, 30, 54):
            L.rect(x, 0, 3, 36, '#2a1c14')
        L.circle(56, 26, 6, '#2a1c14'); L.circle(56, 26, 3, '#1a0c06')
        L.glow(32, 30, 26, '#ff7a1c', .35)
        L.rect(0, 36, W, 12, '#140a06'); L.hline(0, W - 1, 36, '#5a3a1a')
        for x in range(0, W, 5): L.set(x, 40, '#e8b64a')
    elif kind == 'vault':
        L.rect(0, 0, W, 48, '#0a140e')
        L.circle(32, 20, 17, '#1c2a22', '#121c16', '#2a3a30')
        L.circle(32, 20, 12, '#14201a')
        for a in range(8):
            L.set(32 + round(14 * math.cos(a * .785)), 20 + round(14 * math.sin(a * .785)), '#5a6a5a')
        for y, n in ((40, 6), (36, 4)):
            for i in range(n):
                x = 32 - n * 5 + i * 10 + (5 if n == 4 else 0)
                L.rect(x, y, 9, 4, '#e8b64a'); L.hline(x, x + 8, y, '#ffe39a'); L.hline(x, x + 8, y + 3, '#8a6420')
        L.rect(0, 44, W, 4, '#06100a')
    elif kind == 'pedestal':  # for Gear / items
        L.rect(0, 0, W, 48, '#05070a')
        for y in range(0, 48, 3): L.hline(0, W - 1, y, '#080c10')
        L.glow(32, 22, 26, accent, .32)
        L.ellipse(32, 42, 18, 3, '#1a2026', None, '#2a343e')
        L.ellipse(32, 41, 14, 2, '#2a343e')
    elif kind == 'dossier':  # for Contracts
        L.rect(0, 0, W, 48, '#0a0806')
        L.glow(32, 24, 34, accent, .28)
        for y in range(0, 48, 2):
            for x in range(W):
                if (x + y) % 7 == 0: L.set(x, y, mix(L.get(x, y) or (0, 0, 0), (40, 30, 20), .4))
    elif kind == 'skyline':  # for Properties
        L.rect(0, 0, W, 48, '#0a0614')
        for y in range(0, 20): L.hline(0, W - 1, y, mix('#1a0a2a', '#3a0a1a', y / 20))
        for k in range(18): L.set(R.randint(0, W - 1), R.randint(0, 16), '#5a5a8a')
        for x in range(0, W, 7):
            h = R.randint(8, 20); L.rect(x, 40 - h, 6, h, '#120c1e')
        L.rect(0, 40, W, 8, '#08060e'); L.hline(0, W - 1, 40, '#2a2040')
    elif kind == 'throne':  # for Titles
        L.rect(0, 0, W, 48, '#100806')
        L.glow(32, 20, 34, '#e8b64a', .3)
        for x in range(0, W, 8): L.rect(x + 3, 0, 2, 40, '#2a1a0c')
        L.rect(0, 40, W, 8, '#2a0a10'); L.hline(0, W - 1, 40, '#e8b64a')
    return L
