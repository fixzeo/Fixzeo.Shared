"""Fixzeo logo: the interlocking F + Z mark, as vector paths and app-icon PNGs.

One geometry feeds both outputs, so the in-app logo and the launcher icons always match.

Usage (from the repo root):
  python -I packages/ui/scripts/generate-logo.py <preview-dir>

Writes:
  packages/ui/src/LogoPaths.ts                  the mark as SVG path data (viewBox 0 0 360 360)
  apps/{customer,pro}/assets/images/*.png       icon, adaptive icon layers, splash, favicon
  <preview-dir>/logo-preview.html               a page that shows every output side by side
"""

import math
import os
import sys

from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))

# ---- Geometry (a 360 x 360 box; strokes are 36 wide; every cut runs parallel to the Z diagonal) ----
S = 36.0  # stroke
K = 0.9  # the diagonal moves 0.9 left for every 1 down


def diag_left(y):
    return 291.0 - K * (y - 44.0)


def diag_right(y):
    return diag_left(y) + 49.0


def arc(cx, cy, r, a0, a1, n=10):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def clip(poly, x0, y0, x1, y1):
    """Sutherland-Hodgman clip of a polygon to an axis-aligned box."""

    def run(pts, inside, cross):
        out = []
        for i, p in enumerate(pts):
            q = pts[i - 1]
            if inside(p):
                if not inside(q):
                    out.append(cross(q, p))
                out.append(p)
            elif inside(q):
                out.append(cross(q, p))
        return out

    def at_x(x):
        return lambda a, b: (x, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]))

    def at_y(y):
        return lambda a, b: (a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), y)

    poly = run(poly, lambda p: p[0] >= x0, at_x(x0))
    poly = run(poly, lambda p: p[0] <= x1, at_x(x1))
    poly = run(poly, lambda p: p[1] >= y0, at_y(y0))
    return run(poly, lambda p: p[1] <= y1, at_y(y1))


def cut_bar(x_left, y0, y1, cut_x_at):
    """A horizontal bar whose right end is cut along the diagonal (cut_x_at(y) gives the end)."""
    return [(x_left, y0), (cut_x_at(y0), y0), (cut_x_at(y1), y1), (x_left, y1)]


R_OUT = 36.0  # top-left and bottom-right outer corners
R_IN = 12.0  # inner corner where the right stroke meets the bottom stroke

PIECES = [
    # Top stroke, rounded at the top left; its right end follows the diagonal's outer edge.
    arc(R_OUT, R_OUT, R_OUT, 180, 270) + [(361.0, 0.0), (361.0, 44.0 - (361.0 - diag_right(44.0)) / K), (diag_right(S), S), (0.0, S)],
    # Left stroke (the F's spine).
    [(0.0, R_OUT), (S, R_OUT), (S, 360.0), (0.0, 360.0)],
    # The Z diagonal, from the top stroke to the bottom stroke.
    clip([(diag_left(0), 0.0), (diag_right(0), 0.0), (diag_right(360), 360.0), (diag_left(360), 360.0)], 76.0, 0.0, 361.0, 360.0),
    # Bottom stroke, rounded at the bottom right.
    [(76.0, 324.0), (361.0, 324.0)] + arc(361.0 - R_OUT, 360.0 - R_OUT, R_OUT, 0, 90) + [(76.0, 360.0)],
    # Right stroke, its top cut along the diagonal.
    [(325.0, 112.7), (361.0, 72.7), (361.0, 330.0), (325.0, 330.0)],
    # Inner fillet between the right and bottom strokes.
    [(325.0, 324.0)] + arc(325.0 - R_IN, 324.0 - R_IN, R_IN, 0, 90),
    # The F's upper arm (floats free of the spine, like the reference).
    cut_bar(76.0, 76.0, 112.0, lambda y: 212.0 - K * (y - 76.0)),
    # The F's middle arm, joined to the spine.
    cut_bar(0.0, 164.0, 200.0, lambda y: 130.0 - K * (y - 164.0)),
    # The Z's inner bar, cut on its left end and square on its right.
    [(203.0, 248.0), (285.0, 248.0), (285.0, 284.0), (203.0 - K * 36.0, 284.0)],
]


def path_d():
    out = []
    for poly in PIECES:
        cmds = [f'M{poly[0][0]:.1f} {poly[0][1]:.1f}'] + [f'L{x:.1f} {y:.1f}' for x, y in poly[1:]] + ['Z']
        out.append(''.join(cmds))
    return ''.join(out)


# ---- Colours (navy brand; the "shine" is a bright azure-to-cyan sweep) ----
ON_LIGHT = [(0.0, '#13294B'), (0.55, '#2F5BB8'), (1.0, '#2BA9E6')]
ON_DARK = [(0.0, '#6C8CFF'), (0.5, '#4FA3FF'), (1.0, '#45E3FF')]
TILE = ('#1D3B6F', '#0B1630')  # icon background: navy at the top left, near-black navy at the bottom right


def hex_rgb(h):
    return tuple(int(h[i : i + 2], 16) for i in (1, 3, 5))


def lerp_stops(stops, t):
    t = max(0.0, min(1.0, t))
    for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
        if t <= t1:
            u = (t - t0) / (t1 - t0) if t1 > t0 else 0
            a, b = hex_rgb(c0), hex_rgb(c1)
            return tuple(round(a[i] + (b[i] - a[i]) * u) for i in range(3))
    return hex_rgb(stops[-1][1])


def diagonal_gradient(size, stops):
    """Top-left to bottom-right gradient, drawn small and scaled up (smooth and fast)."""
    n = 256
    g = Image.new('RGB', (n, n))
    px = g.load()
    for y in range(n):
        for x in range(n):
            px[x, y] = lerp_stops(stops, (x + y) / (2 * (n - 1)))
    return g.resize((size, size), Image.BICUBIC)


def mark_mask(size, box, ss=4):
    """Anti-aliased mask of the mark, fitted into box=(x, y, w) of a size x size canvas."""
    big = Image.new('L', (size * ss, size * ss), 0)
    d = ImageDraw.Draw(big)
    bx, by, bw = box
    f = bw / 361.0
    for poly in PIECES:
        d.polygon([((bx + x * f) * ss, (by + y * f) * ss) for x, y in poly], fill=255)
    return big.resize((size, size), Image.LANCZOS)


def rounded_tile(size, radius, stops_pair, ss=4):
    grad = diagonal_gradient(size, [(0.0, stops_pair[0]), (1.0, stops_pair[1])]).convert('RGBA')
    m = Image.new('L', (size * ss, size * ss), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size * ss - 1, size * ss - 1], radius=radius * ss, fill=255)
    grad.putalpha(m.resize((size, size), Image.LANCZOS))
    return grad


def glossy_mark(size, box, stops, glow=True):
    """The mark in a bright gradient, with a soft glow and a light sheen across the top half."""
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    mask = mark_mask(size, box)
    if glow:
        halo = Image.new('RGBA', (size, size), hex_rgb(stops[1][1]) + (0,))
        halo.putalpha(mask.filter(ImageFilter.GaussianBlur(size * 0.035)).point(lambda v: int(v * 0.55)))
        canvas = Image.alpha_composite(canvas, halo)
    bx, by, bw = box
    grad = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    g = diagonal_gradient(int(bw), stops).convert('RGBA')
    grad.paste(g, (int(bx), int(by)))
    # Sheen: white fading out from the top of the mark to its middle.
    sheen = Image.new('L', (size, size), 0)
    sp = sheen.load()
    for y in range(int(by), min(size, int(by + bw * 0.5))):
        v = int(70 * (1 - (y - by) / (bw * 0.5)))
        for x in range(int(bx), min(size, int(bx + bw))):
            sp[x, y] = v
    white = Image.new('RGBA', (size, size), (255, 255, 255, 255))
    grad = Image.composite(white, grad, sheen)
    grad.putalpha(mask)
    return Image.alpha_composite(canvas, grad)


def icon_full(size, mark_frac=0.5, radius=0):
    tile = rounded_tile(size, radius, TILE) if radius else diagonal_gradient(size, [(0.0, TILE[0]), (1.0, TILE[1])]).convert('RGBA')
    w = size * mark_frac
    return Image.alpha_composite(tile, glossy_mark(size, ((size - w) / 2, (size - w) / 2, w), ON_DARK))


def write_pngs():
    icon = icon_full(1024, 0.5)
    background = diagonal_gradient(512, [(0.0, TILE[0]), (1.0, TILE[1])]).convert('RGBA')
    # Adaptive icons: the launcher crops to a circle or squircle inside the middle 66%, so the mark sits at 38%.
    fw = 512 * 0.38
    foreground = glossy_mark(512, ((512 - fw) / 2, (512 - fw) / 2, fw), ON_DARK, glow=False)
    mono = Image.new('RGBA', (432, 432), (0, 0, 0, 0))
    mw = 432 * 0.38
    mono.putalpha(mark_mask(432, ((432 - mw) / 2, (432 - mw) / 2, mw)))
    mono = Image.composite(Image.new('RGBA', (432, 432), (255, 255, 255, 255)), mono, mono.getchannel('A'))
    splash = icon_full(512, 0.52, radius=120)
    favicon = icon_full(192, 0.62, radius=40).resize((48, 48), Image.LANCZOS)
    for app in ('customer', 'pro'):
        d = os.path.join(ROOT, 'apps', app, 'assets', 'images')
        icon.save(os.path.join(d, 'icon.png'))
        background.save(os.path.join(d, 'android-icon-background.png'))
        foreground.save(os.path.join(d, 'android-icon-foreground.png'))
        mono.save(os.path.join(d, 'android-icon-monochrome.png'))
        splash.save(os.path.join(d, 'splash-icon.png'))
        favicon.save(os.path.join(d, 'favicon.png'))


def write_ts():
    stops = lambda s: ', '.join(f"{{ offset: {o}, color: '{c}' }}" for o, c in s)
    ts = f"""// Generated by packages/ui/scripts/generate-logo.py. Edit the script, not this file.

/** The Fixzeo F + Z mark as one SVG path, in a 0 0 361 360 viewBox. */
export const LOGO_MARK_PATH =
  '{path_d()}';

export const LOGO_VIEWBOX = '0 0 361 360';

/** Gradient stops for the mark: deep navy to azure on light screens, periwinkle to cyan on dark ones. */
export const LOGO_STOPS_LIGHT = [{stops(ON_LIGHT)}] as const;
export const LOGO_STOPS_DARK = [{stops(ON_DARK)}] as const;

/** The app-icon tile behind the mark: navy at the top left to near-black navy at the bottom right. */
export const LOGO_TILE = ['{TILE[0]}', '{TILE[1]}'] as const;
"""
    with open(os.path.join(ROOT, 'packages', 'ui', 'src', 'LogoPaths.ts'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(ts)


def write_preview(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    d = path_d()
    grad = lambda gid, s: f'<linearGradient id="{gid}" x1="0" y1="0" x2="1" y2="1">' + ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in s) + '</linearGradient>'
    mark = lambda gid: f'<svg viewBox="0 0 361 360" width="120" height="120"><defs>{grad(gid, ON_LIGHT if gid == "l" else ON_DARK)}</defs><path d="{d}" fill="url(#{gid})"/></svg>'
    imgs = ''.join(
        f'<figure><img src="file:///{os.path.join(ROOT, "apps/customer/assets/images", n).replace(os.sep, "/")}" width="{w}"><figcaption>{n}</figcaption></figure>'
        for n, w in (('icon.png', 180), ('splash-icon.png', 140), ('android-icon-foreground.png', 140), ('android-icon-monochrome.png', 120), ('favicon.png', 48))
    )
    html = f"""<!doctype html><meta charset="utf-8"><style>body{{font-family:system-ui;margin:24px;background:#F5F7FB}}
.row{{display:flex;gap:24px;align-items:center;margin-bottom:24px}} .card{{padding:24px;border-radius:16px;display:flex;gap:16px;align-items:center}}
.word{{font:800 56px system-ui;letter-spacing:-1px}} figure{{margin:0;text-align:center;font-size:12px}} img{{background:#ccc}}</style>
<div class="row"><div class="card" style="background:#fff">{mark('l')}<span class="word" style="color:#0E1A2E">fixzeo</span></div>
<div class="card" style="background:#0B1630">{mark('d')}<span class="word" style="color:#fff">fixzeo</span></div></div>
<div class="row">{imgs}</div>"""
    with open(os.path.join(out_dir, 'logo-preview.html'), 'w', encoding='utf-8') as f:
        f.write(html)


if __name__ == '__main__':
    write_ts()
    write_pngs()
    if len(sys.argv) > 1:
        write_preview(sys.argv[1])
    print('ok')
