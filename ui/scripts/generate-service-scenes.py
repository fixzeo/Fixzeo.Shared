"""Fixzeo service scenes v2: original flat vector art, one palette, mixed characters, poses and
object close-ups. Usage: python -I scenes2.py <preview.html> <ServiceScenes.ts>"""
import sys

F = 142
C = {
    'blob': '#FCE6E3', 'blob2': '#F8D6D2', 'floor': '#E9BDB8',
    'coral': '#D96868', 'coralS': '#B9524C', 'coralL': '#F4A9A0', 'navy': '#2F3A56', 'navyS': '#232C44',
    'glove': '#F2B24C', 'shoe': '#231A1A', 'hair': '#2B1E1E',
    'white': '#FFFFFF', 'off': '#F3ECEA', 'line': '#E3D6D3', 'metal': '#B9C1CC', 'metalD': '#8792A2',
    'water': '#7CC6EE', 'waterD': '#4FA9DC', 'wood': '#E3AA6E', 'woodD': '#C68A4E',
    'yellow': '#F6C343', 'green': '#4FB477', 'dark': '#3A3036', 'peach': '#F7B6A3', 'wall': '#F8EFED',
}

# Three technicians in the same palette.
LOOKS = [
    dict(shirt=C['coral'], shirtS=C['coralS'], over=C['navy'], overS=C['navyS'], skin='#F2C8A0', skinS='#DDA77E', hair='cap'),
    dict(shirt=C['navy'], shirtS=C['navyS'], over=C['coral'], overS=C['coralS'], skin='#C98E66', skinS='#A8704C', hair='pony'),
    dict(shirt=C['peach'], shirtS='#E8957F', over=C['navy'], overS=C['navyS'], skin='#8D5B3E', skinS='#6E432C', hair='curly'),
]


def rect(x, y, w, h, fill, rx=0, extra=''):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" {extra}/>'


def circ(cx, cy, r, fill, extra=''):
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" {extra}/>'


def ell(cx, cy, rx, ry, fill, extra=''):
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{fill}" {extra}/>'


def path(d, fill='none', stroke=None, w=None, extra=''):
    s = f' stroke="{stroke}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"' if stroke else ''
    return f'<path d="{d}" fill="{fill}"{s} {extra}/>'


def line(x1, y1, x2, y2, stroke, w):
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{stroke}" stroke-width="{w}" stroke-linecap="round"/>'


def drops(points, color=None, s=1):
    return ''.join(path(f'M{x} {y-4*s} Q{x+3*s} {y+1*s} {x} {y+3*s} Q{x-3*s} {y+1*s} {x} {y-4*s} Z', color or C['water']) for x, y in points)


def sparkle(x, y, r=4, color=None):
    c = color or C['yellow']
    return path(f'M{x} {y-r} L{x+r*0.3} {y-r*0.3} L{x+r} {y} L{x+r*0.3} {y+r*0.3} L{x} {y+r} L{x-r*0.3} {y+r*0.3} L{x-r} {y} L{x-r*0.3} {y-r*0.3} Z', c)


# ---------------------------------------------------------------- backdrops (all blush, different shapes)
def backdrop(kind):
    floor = line(8, F + 1, 152, F + 1, C['floor'], 2)
    if kind == 'blob':
        return path('M18 120 C6 92 14 50 46 34 C76 18 118 22 138 48 C156 72 152 112 140 132 L22 132 Z', C['blob']) + circ(132, 30, 7, C['blob2']) + circ(24, 40, 4, C['blob2']) + floor
    if kind == 'arch':
        return path('M30 142 L30 70 Q30 26 80 26 Q130 26 130 70 L130 142 Z', C['blob']) + circ(140, 40, 5, C['blob2']) + circ(20, 60, 3, C['blob2']) + floor
    if kind == 'circle':
        return circ(81, 78, 62, C['blob']) + circ(136, 26, 6, C['blob2']) + circ(26, 126, 4, C['blob2'])
    if kind == 'card':
        return rect(18, 22, 126, 118, C['blob'], 26) + circ(140, 30, 6, C['blob2']) + circ(20, 132, 4, C['blob2'])
    raise KeyError(kind)


# ---------------------------------------------------------------- tools
def tool(kind, hx, hy, angle=0, s=1.3):
    t = {
        'wrench': path('M0 0 L14 0', stroke=C['metalD'], w=3.4) + path('M13 -4 a4 4 0 1 1 0 8', stroke=C['metalD'], w=3),
        'screwdriver': path('M0 0 L7 0', stroke=C['yellow'], w=4.4) + path('M7 0 L16 0', stroke=C['metalD'], w=1.8),
        'drill': rect(-3, -5, 16, 9, C['coralS'], 3) + rect(-1, 2, 6, 10, C['dark'], 2) + path('M13 -1 L21 -1', stroke=C['metalD'], w=2),
        'plunger': path('M0 0 L0 22', stroke=C['woodD'], w=3) + path('M-7 26 Q0 16 7 26 Z', fill=C['coralS']),
        'roller': path('M0 0 L0 -12 L10 -12', stroke=C['metalD'], w=2) + rect(6, -20, 6, 16, C['peach'], 2),
        'spray': rect(-3, -6, 8, 13, C['water'], 2) + rect(-1, -10, 5, 5, C['navy'], 1),
        'none': '',
    }[kind]
    return f'<g transform="translate({hx} {hy}) rotate({angle}) scale({s})">{t}</g>'


def head(x, y, L):
    """Head centred at (x, y), facing right."""
    o = [circ(x, y, 10, L['skin'])]
    if L['hair'] == 'pony':
        o.append(path(f'M{x-10} {y-1} Q{x-11} {y-13} {x} {y-12} Q{x+10} {y-12} {x+10} {y-3} Q{x+3} {y-8} {x-4} {y-6} Q{x-6} {y} {x-8} {y+3} Z', C['hair']))
        o.append(path(f'M{x-9} {y-6} Q{x-20} {y-2} {x-17} {y+12} Q{x-12} {y+4} {x-8} {y}', C['hair']))
        o.append(circ(x - 9, y - 5, 2.2, C['coral']))
    elif L['hair'] == 'curly':
        o += [circ(x + dx, y + dy, r, C['hair']) for dx, dy, r in [(-7, -6, 5), (-2, -10, 5), (4, -10, 4.6), (9, -6, 3.6), (-9, 0, 4)]]
    else:  # cap
        o.append(path(f'M{x-9} {y+2} Q{x-11} {y+10} {x-4} {y+11} Q{x-6} {y+5} {x-3} {y+2} Z', C['hair']))
        o.append(path(f'M{x-11} {y-2} Q{x-10} {y-15} {x+1} {y-14} Q{x+11} {y-13} {x+10} {y-2} Z', C['coral']))
        o.append(path(f'M{x+5} {y-3} L{x+19} {y-2} Q{x+19} {y+1} {x+15} {y+1} L{x+5} {y} Z', C['coralS']))
    o.append(circ(x - 4, y + 2, 2.6, L['skinS']))
    o.append(circ(x + 6, y, 1.3, C['hair']))
    o.append(circ(x + 5, y + 5, 2.2, C['peach'], 'opacity="0.6"'))
    o.append(path(f'M{x+3} {y+6} Q{x+6} {y+8} {x+8} {y+5}', stroke=L['skinS'], w=1.2))
    return ''.join(o)


def arm(sx, sy, hx, hy, color, w=7.5):
    if hy < sy - 10:
        ex, ey = (sx + hx) / 2 + 6, (sy + hy) / 2 + 2
    else:
        ex, ey = (sx + hx) / 2 - 2, max(sy, hy) + 8
    return path(f'M{sx} {sy} Q{ex} {ey} {hx} {hy}', stroke=color, w=w)


def person(x, hand, L, pose='stand', held='wrench', angle=0, back_hand=None, f=F):
    """Standing or kneeling technician facing right; feet on line f."""
    hx, hy = hand
    oy = 0 if pose == 'stand' else 18
    o = []
    if pose == 'stand':
        o.append(path(f'M{x-8} {f-42} L{x-1} {f-42} L{x-3} {f-4} L{x-12} {f-4} Z', L['overS']))
        o.append(path(f'M{x} {f-42} L{x+9} {f-42} L{x+12} {f-4} L{x+3} {f-4} Z', L['over']))
        o.append(ell(x - 9, f - 2, 7.5, 3.6, C['shoe']) + ell(x + 10, f - 2, 7.5, 3.6, C['shoe']))
    else:
        o.append(path(f'M{x-3} {f-26} L{x-7} {f-6} L{x-20} {f-5}', stroke=L['overS'], w=10) + ell(x - 24, f - 3, 5, 3, C['shoe']))
        o.append(path(f'M{x+2} {f-26} L{x+18} {f-24} L{x+19} {f-5}', stroke=L['over'], w=10) + ell(x + 22, f - 2, 7, 3.4, C['shoe']))
    sy = f - 68 + oy
    bx, by = back_hand if back_hand else (x - 13, sy + 28)
    o.append(arm(x - 8, sy + 4, bx, by, L['shirtS'], 7) + circ(bx, by, 4, C['glove']))
    o.append(rect(x - 12, sy - 2, 24, 36, L['shirt'], 8))
    o.append(path(f'M{x-12} {sy+8} Q{x-12} {sy-2} {x-2} {sy-2} L{x-2} {sy+30} L{x-12} {sy+30} Z', L['shirtS'], extra='opacity="0.35"'))
    o.append(path(f'M{x-10} {sy+12} L{x+10} {sy+12} L{x+11} {sy+34} L{x-11} {sy+34} Z', L['over']))
    o.append(line(x - 8, sy + 13, x - 6, sy + 1, L['over'], 3) + line(x + 8, sy + 13, x + 6, sy + 1, L['over'], 3))
    o.append(rect(x - 5, sy + 17, 10, 7, L['overS'], 2) + rect(x - 11, sy + 30, 22, 4, C['dark'], 1))
    o.append(circ(x - 6, sy + 12, 1.4, C['yellow']) + circ(x + 6, sy + 12, 1.4, C['yellow']))
    o.append(rect(x - 3, sy - 8, 6, 8, L['skinS'], 2))
    o.append(head(x + 1, sy - 15, L))
    o.append(arm(x + 7, sy + 4, hx, hy, L['shirt']))
    o.append(tool(held, hx, hy, angle))
    o.append(circ(hx, hy, 4.4, C['glove']))
    return ''.join(o)


def lying(x, hand, L, held='wrench', angle=-60):
    """Technician lying on the floor on their back, head to the right, knees up."""
    hx, hy = hand
    o = [path(f'M{x} {F-9} L{x-16} {F-30} L{x-30} {F-5}', stroke=L['overS'], w=10) + ell(x - 34, F - 3, 7, 3.4, C['shoe'])]
    o.append(path(f'M{x+2} {F-8} L{x-10} {F-26} L{x-20} {F-4}', stroke=L['over'], w=10) + ell(x - 24, F - 2, 7, 3.4, C['shoe']))
    o.append(rect(x - 4, F - 20, 40, 18, L['shirt'], 8))
    o.append(rect(x - 4, F - 20, 20, 18, L['over'], 6))
    o.append(rect(x + 14, F - 18, 3, 14, L['over'], 1))
    o.append(head(x + 46, F - 12, L))
    o.append(arm(x + 28, F - 16, hx, hy, L['shirt']))
    o.append(tool(held, hx, hy, angle))
    o.append(circ(hx, hy, 4.4, C['glove']))
    return ''.join(o)


def ladder(x, top, bottom=F):
    o = line(x - 12, top, x - 15, bottom, C['woodD'], 2.8) + line(x + 12, top, x + 15, bottom, C['woodD'], 2.8)
    n = int((bottom - top) / 11)
    o += ''.join(line(x - 12 - i * 0.3, top + 6 + i * 11, x + 12 + i * 0.3, top + 6 + i * 11, C['wood'], 2.6) for i in range(n))
    return o


def toolbox(x, y=F):
    return (rect(x, y - 12, 24, 12, C['coralS'], 2) + rect(x, y - 12, 24, 4, C['coral'], 2)
            + path(f'M{x+7} {y-12} L{x+7} {y-17} L{x+17} {y-17} L{x+17} {y-12}', stroke=C['dark'], w=2))


def mirror(svg_body):
    return f'<g transform="translate(162 0) scale(-1 1)">{svg_body}</g>'


def big_wrench(x, y, angle, s=1.0):
    t = path('M0 0 L34 0', stroke=C['metalD'], w=6) + path('M33 -8 a8 8 0 1 1 0 16', stroke=C['metalD'], w=6) + rect(-4, -4, 14, 8, C['coral'], 3)
    return f'<g transform="translate({x} {y}) rotate({angle}) scale({s})">{t}</g>'


def big_screwdriver(x, y, angle):
    t = rect(0, -5, 20, 10, C['yellow'], 4) + rect(4, -5, 3, 10, '#E0A92E', 1) + path('M20 0 L40 0', stroke=C['metalD'], w=3)
    return f'<g transform="translate({x} {y}) rotate({angle})">{t}</g>'


# ---------------------------------------------------------------- scenes
def scene(kind):
    L0, L1, L2 = LOOKS
    if kind == 'plumbing':  # lying under a wall basin
        t = backdrop('blob') + rect(92, 18, 64, 124, C['wall'], 0, 'opacity="0.6"')
        t += rect(96, F - 82, 52, 26, C['white'], 4) + ell(122, F - 82, 24, 5, C['off']) + ell(122, F - 83, 19, 3.4, C['line'])
        t += path(f'M134 {F-82} L134 {F-96} Q134 {F-101} 128 {F-101} L122 {F-101}', stroke=C['metalD'], w=3.4)
        t += path(f'M118 {F-56} L118 {F-44} Q118 {F-36} 126 {F-36} Q134 {F-36} 134 {F-44} L134 {F-48} L152 {F-48}', stroke=C['metal'], w=5)
        t += drops([(126, F - 28)], C['waterD'])
        return t + lying(56, (116, F - 42), L0) + toolbox(16)
    if kind == 'electrical':  # woman at the panel
        t = backdrop('arch') + rect(98, F - 106, 46, 58, '#E7E2E6', 4) + rect(102, F - 100, 38, 46, C['white'], 3)
        t += ''.join(rect(106 + i * 8, F - 94, 5, 12, [C['coral'], C['green']][i % 2], 1.5) for i in range(4))
        t += ''.join(rect(106 + i * 8, F - 76, 5, 12, [C['green'], C['coral']][i % 2], 1.5) for i in range(4))
        t += path(f'M150 {F-120} L144 {F-108} L150 {F-108} L145 {F-96}', stroke=C['yellow'], w=3)
        return t + person(62, (104, F - 82), L1, held='screwdriver', angle=-10) + toolbox(112)
    if kind == 'carpentry':  # object: saw cutting a plank on trestles
        t = backdrop('card')
        t += rect(30, F - 42, 6, 40, C['woodD'], 2) + rect(124, F - 42, 6, 40, C['woodD'], 2)
        t += rect(22, F - 52, 116, 12, C['wood'], 3) + line(30, F - 46, 130, F - 46, C['woodD'], 1)
        t += path(f'M82 {F-52} L106 {F-96} L124 {F-86} L92 {F-52} Z', C['metal']) + ''.join(line(84 + i * 3, F - 52 - i * 5.4, 87 + i * 3, F - 52 - i * 5.4, C['metalD'], 1.2) for i in range(7))
        t += rect(106, F - 108, 28, 16, C['coral'], 6, 'transform="rotate(28 120 -100)"'.replace('-100', str(F - 100))) + rect(114, F - 103, 10, 6, C['coralS'], 3, f'transform="rotate(28 120 {F-100})"')
        t += ''.join(circ(70 + dx, F - 30 + dy, 1.8, C['wood']) for dx, dy in [(0, 0), (6, 8), (-4, 14), (10, 18), (2, 24)])
        t += rect(36, F - 66, 34, 5, C['yellow'], 2, f'transform="rotate(-12 52 {F-64})"') + path(f'M70 {F-71} L76 {F-70} L70 {F-66} Z', C['dark'], extra=f'transform="rotate(-12 52 {F-64})"')
        return t
    if kind == 'waterproofing':  # on a ladder rolling the damp wall
        t = backdrop('blob') + rect(92, 16, 62, F - 16, C['wall'])
        t += rect(92, 16, 62, 8, C['coralS']) + ell(134, 44, 13, 10, '#D9C7B9', 'opacity="0.8"') + ell(140, 70, 8, 10, '#D9C7B9', 'opacity="0.7"')
        t += rect(96, 50, 24, 70, C['peach'], 2, 'opacity="0.55"') + drops([(130, 32), (140, 28), (146, 40)])
        return t + ladder(66, F - 34) + person(64, (102, 46), L2, held='roller', f=F - 30)
    if kind == 'cleaning':  # object: bucket, spray, sponge and bubbles
        t = backdrop('circle')
        t += path(f'M40 {F-46} L84 {F-46} L78 {F-4} L46 {F-4} Z', C['coral']) + ell(62, F - 46, 22, 5, C['coralS']) + ell(62, F - 47, 18, 3, C['water'])
        t += path(f'M42 {F-44} Q62 {F-80} 82 {F-44}', stroke=C['metalD'], w=2.4)
        t += rect(96, F - 62, 24, 58, C['navy'], 8) + rect(100, F - 50, 16, 18, C['white'], 3) + rect(102, F - 76, 12, 16, C['navyS'], 3) + path(f'M114 {F-74} L126 {F-74} L126 {F-68}', stroke=C['navyS'], w=4)
        t += rect(122, F - 18, 26, 14, C['yellow'], 4) + rect(122, F - 18, 26, 5, C['green'], 3)
        t += ''.join(circ(cx, cy, r, C['white'], f'stroke="{C["water"]}" stroke-width="1.4"') for cx, cy, r in [(58, F - 64, 6), (70, F - 76, 4), (48, F - 82, 3), (134, F - 86, 5), (142, F - 70, 3)])
        t += sparkle(130, F - 104, 6, C['water']) + sparkle(36, F - 100, 4)
        return t
    if kind == 'tap':  # object: big wall tap with drip and wrench
        t = backdrop('circle') + rect(26, 46, 20, 36, C['off'], 6)
        t += rect(40, 56, 62, 16, C['metal'], 8) + rect(40, 56, 62, 5, C['white'], 4, 'opacity="0.6"')
        t += path('M94 64 Q112 64 112 84 L112 92', stroke=C['metal'], w=14) + rect(104, 90, 16, 6, C['metalD'], 3)
        t += rect(62, 36, 8, 22, C['metalD'], 3) + rect(50, 30, 32, 9, C['coral'], 4)
        t += drops([(112, 108)], C['water'], 2.2) + ell(112, 128, 14, 3, C['water'], 'opacity="0.6"')
        t += big_wrench(34, 120, -20, 1.0) + sparkle(132, 52, 5)
        return t
    if kind == 'sink':  # woman kneeling with plunger, facing left
        body = backdrop('blob') + vanity(96) + drops([(110, F - 54)], C['waterD'])
        return mirror(body + person(60, (110, F - 52), L1, pose='kneel', held='plunger'))
    if kind == 'toilet':  # object: toilet with plunger and sparkles
        t = backdrop('arch') + rect(52, 34, 56, 36, C['white'], 6, f'stroke="{C["line"]}" stroke-width="2"') + rect(48, 30, 64, 8, C['off'], 4) + circ(98, 46, 3, C['metal'])
        t += path(f'M38 {F-66} L122 {F-66} L122 {F-58} Q118 {F-28} 96 {F-24} L98 {F} L62 {F} L64 {F-24} Q42 {F-30} 38 {F-58} Z', C['white'], extra=f'stroke="{C["line"]}" stroke-width="2"')
        t += ell(80, F - 66, 42, 9, C['off']) + ell(80, F - 66, 32, 5.5, C['water'], 'opacity="0.55"')
        t += line(136, F - 72, 128, F - 8, C['woodD'], 4) + path(f'M118 {F-8} Q128 {F-24} 140 {F-8} Z', C['coralS'])
        t += sparkle(30, 46, 5) + sparkle(128, 34, 4) + sparkle(140, 92, 3, C['water'])
        return t
    if kind == 'shower':
        t = backdrop('card') + path(f'M138 {F} L138 {F-96} Q138 {F-104} 130 {F-104} L118 {F-104}', stroke=C['metalD'], w=3.4)
        t += path(f'M108 {F-104} L128 {F-104} L124 {F-98} L112 {F-98} Z', C['metal']) + ''.join(line(112 + i * 4, F - 94, 109 + i * 4, F - 76, C['water'], 2) for i in range(4))
        t += rect(132, F - 66, 12, 4, C['metal'], 2)
        return t + person(66, (116, F - 96), L2, held='wrench', angle=-60)
    if kind == 'geyser':  # object: geyser with steam and thermometer
        t = backdrop('circle') + rect(52, 26, 56, 86, C['white'], 26, f'stroke="{C["line"]}" stroke-width="2"')
        t += rect(52, 56, 56, 10, C['coral']) + circ(80, 84, 11, C['off']) + circ(80, 84, 8, C['white']) + line(80, 84, 85, 78, C['coral'], 2) + circ(80, 84, 2, C['dark'])
        t += path('M68 112 L68 132 M92 112 L92 132', stroke=C['metalD'], w=4) + circ(68, 128, 4, C['coral']) + circ(92, 128, 4, C['waterD'])
        t += ''.join(path(f'M{x} 22 Q{x-4} 18 {x} 14 Q{x+4} 10 {x} 7', stroke=C['line'], w=2.4) for x in (70, 80, 90))
        t += rect(118, 46, 9, 46, C['white'], 4.5, f'stroke="{C["line"]}" stroke-width="2"') + rect(120.5, 66, 4, 24, C['coral'], 2) + circ(122.5, 92, 7, C['coral'])
        return t
    if kind == 'pipe':  # object: pipe joint leaking, big wrench on it
        t = backdrop('card') + path('M18 56 L80 56 L80 104 L144 104', stroke=C['metal'], w=12) + path('M18 52 L80 52', stroke=C['white'], w=2, extra='opacity="0.6"')
        t += rect(70, 44, 22, 24, C['metalD'], 4) + rect(70, 94, 22, 22, C['metalD'], 4) + rect(116, 96, 12, 16, C['coral'], 3)
        t += drops([(81, 78), (88, 88)], C['water'], 1.6) + ell(80, 132, 18, 3, C['water'], 'opacity="0.6"')
        t += big_wrench(96, 42, 30, 1.0) + sparkle(136, 40, 5)
        return t
    if kind == 'pump':  # curly-haired tech crouching, facing left
        body = backdrop('blob') + rect(100, F - 30, 46, 30, C['coralS'], 6) + rect(100, F - 30, 46, 8, C['coral'], 6)
        body += ''.join(line(106 + i * 6, F - 18, 106 + i * 6, F - 6, '#A8403F', 2) for i in range(5))
        body += path(f'M124 {F-30} L124 {F-60} L150 {F-60}', stroke=C['metal'], w=6) + circ(124, F - 44, 5, C['metalD']) + rect(96, F - 4, 54, 4, C['dark'], 2)
        return mirror(body + person(56, (104, F - 34), L2, pose='kneel', held='wrench', angle=-20) + drops([(146, F - 70)]))
    if kind == 'fan':  # up a ladder
        t = backdrop('arch') + line(126, 8, 126, 22, C['dark'], 2.4) + ell(126, 24, 7, 4, C['white'], f'stroke="{C["line"]}" stroke-width="1.5"')
        t += path('M119 24 Q106 21 98 28 Q110 31 119 27 Z', C['woodD']) + path('M133 24 Q146 21 156 28 Q144 31 133 27 Z', C['wood']) + circ(126, 29, 3, C['coral'])
        return t + ladder(74, F - 34) + person(72, (118, 32), L0, held='screwdriver', angle=-60, f=F - 30)
    if kind == 'socket':  # object: socket, plug and spark
        t = backdrop('circle') + rect(38, 46, 62, 62, C['white'], 12, f'stroke="{C["line"]}" stroke-width="2.4"') + rect(46, 54, 46, 46, C['off'], 9)
        t += circ(62, 77, 4.2, C['dark']) + circ(76, 77, 4.2, C['dark'])
        t += rect(104, 66, 24, 22, C['navy'], 6) + rect(96, 70, 10, 4, C['metalD'], 1) + rect(96, 80, 10, 4, C['metalD'], 1)
        t += path('M128 77 Q146 77 144 104 Q142 128 120 130', stroke=C['navy'], w=4)
        t += path('M88 54 L84 62 L90 62 L86 70', stroke=C['yellow'], w=2.6) + sparkle(104, 48, 5) + big_screwdriver(30, 128, -14)
        return t
    if kind == 'bulb':  # object: three pendants, centre one glowing
        t = backdrop('card')
        for x, len_, on in [(46, 40, False), (81, 56, True), (116, 32, False)]:
            t += line(x, 22, x, 22 + len_, C['dark'], 2) + path(f'M{x-10} {22+len_} L{x+10} {22+len_} L{x+6} {30+len_} L{x-6} {30+len_} Z', C['coral'] if on else C['navy'])
            if on:
                t += circ(x, 44 + len_, 26, C['yellow'], 'opacity="0.22"') + circ(x, 42 + len_, 11, C['yellow'])
            else:
                t += circ(x, 40 + len_, 8, C['white'], f'stroke="{C["line"]}" stroke-width="1.6"')
        t += sparkle(112, 98, 5) + sparkle(52, 104, 4)
        return t
    if kind == 'power':  # facing left at the MCB box
        body = backdrop('blob') + rect(98, F - 104, 46, 56, '#E7E2E6', 4) + rect(102, F - 98, 38, 44, C['white'], 3)
        body += ''.join(rect(106 + i * 8, F - 92, 5, 12, [C['coral'], C['green']][i % 2], 1.5) for i in range(4)) + ''.join(rect(106 + i * 8, F - 74, 5, 12, [C['green'], C['coral']][i % 2], 1.5) for i in range(4))
        return mirror(body + person(62, (104, F - 82), L0, held='screwdriver', angle=-10))
    if kind == 'tv':  # lifting the TV with both hands
        t = backdrop('arch') + rect(108, F - 32, 44, 32, C['wood'], 3) + rect(108, F - 32, 44, 5, C['woodD'], 3)
        p = person(58, (98, F - 100), L1, held='none', back_hand=(44, F - 100))
        tv = rect(32, F - 134, 76, 38, C['dark'], 4) + rect(36, F - 130, 68, 30, '#4A4152', 2) + path(f'M42 {F-122} L62 {F-122}', stroke='#6A5F73', w=3)
        return t + p + tv
    if kind == 'inverter':  # object: inverter + battery with charge
        t = backdrop('circle') + rect(30, 40, 50, 84, C['white'], 8, f'stroke="{C["line"]}" stroke-width="2"') + rect(38, 50, 34, 18, C['dark'], 3) + rect(42, 54, 18, 10, C['green'], 2)
        t += circ(55, 86, 6, C['coral']) + rect(40, 104, 30, 4, C['line'], 2)
        t += rect(92, 74, 46, 50, C['navy'], 6) + rect(98, 66, 10, 8, C['coral'], 2) + rect(122, 66, 10, 8, C['dark'], 2)
        t += path('M118 84 L108 100 L116 100 L110 116', stroke=C['yellow'], w=4) + path('M80 100 Q86 90 92 96', stroke=C['dark'], w=2.4) + sparkle(140, 50, 5)
        return t
    if kind == 'bell':  # woman fitting a doorbell, facing left
        body = backdrop('card') + door_closed() + rect(90, F - 80, 10, 14, C['white'], 3) + circ(95, F - 73, 2.8, C['coral'])
        body += path(f'M84 {F-88} Q80 {F-80} 84 {F-72} M80 {F-92} Q74 {F-80} 80 {F-68}', stroke=C['yellow'], w=1.8)
        return mirror(body + person(54, (92, F - 64), L1, held='screwdriver', angle=-20))
    if kind == 'lock':  # object: handle, lock and key close-up
        t = backdrop('circle') + rect(30, 22, 74, 120, C['wood'], 6) + rect(36, 30, 62, 50, C['woodD'], 4, 'opacity="0.3"')
        t += rect(78, 58, 18, 62, C['metal'], 6) + rect(52, 70, 40, 10, C['metalD'], 5) + rect(52, 70, 10, 10, C['metal'], 5)
        t += circ(87, 98, 4, C['dark']) + rect(85.5, 98, 3, 8, C['dark'], 1)
        t += rect(87, 101, 30, 4, C['yellow'], 2) + circ(124, 103, 9, C['coral']) + circ(124, 103, 3.5, C['blob'])
        t += sparkle(126, 70, 5) + sparkle(138, 126, 3)
        return t
    if kind == 'door':  # fixing the hinge of an open door
        t = backdrop('arch') + rect(104, F - 112, 44, 112, C['woodD'], 2)
        t += path(f'M108 {F-108} L136 {F-116} L136 {F+2} L108 {F} Z', C['wood']) + circ(131, F - 54, 2.6, C['metalD'])
        t += rect(106, F - 96, 4, 10, C['metalD'], 1) + rect(106, F - 30, 4, 10, C['metalD'], 1)
        return t + person(66, (104, F - 92), L2, held='screwdriver', angle=-15)
    if kind == 'toolbox':  # carrying a shelf plank, bracket on the wall
        t = backdrop('blob') + rect(118, F - 98, 5, 12, C['metalD'], 1) + rect(146, F - 98, 5, 12, C['metalD'], 1)
        t += rect(112, F - 112, 10, 14, C['coral'], 2) + circ(140, F - 104, 6, C['green'])
        p = person(66, (98, F - 62), L0, held='none', back_hand=(52, F - 62))
        plank = rect(24, F - 68, 104, 9, C['wood'], 3) + line(28, F - 64, 124, F - 64, C['woodD'], 1)
        return t + p + plank + toolbox(122)
    if kind == 'drill':  # drilling, facing left
        body = backdrop('card') + rect(96, 18, 58, F - 18, C['wall']) + circ(128, F - 78, 3, C['dark']) + circ(128, F - 52, 3, C['dark'])
        body += ''.join(circ(120 + dx, F - 78 + dy, 1.4, C['metal']) for dx, dy in [(-2, 6), (2, 9), (-4, 12)])
        return mirror(body + person(66, (104, F - 78), L2, held='drill'))
    if kind == 'tiles':  # object: tiled wall, grout float and tub
        t = backdrop('card') + ''.join(rect(30 + c * 26, 30 + r * 26, 24, 24, [C['white'], '#FBEDEA'][(r + c) % 2], 3) for r in range(3) for c in range(4))
        t += rect(78, 56, 24, 24, C['peach'], 3, 'opacity="0.7"')
        t += f'<g transform="rotate(-18 100 112)">' + rect(80, 104, 44, 12, C['metal'], 3) + rect(94, 92, 16, 12, C['coral'], 4) + '</g>'
        t += path(f'M30 {F-24} L58 {F-24} L54 {F} L34 {F} Z', C['navy']) + ell(44, F - 24, 14, 3.4, '#E8E1DE') + sparkle(130, 34, 5)
        return t
    raise KeyError(kind)


def vanity(x=96):
    s = rect(x, F - 44, 46, 44, C['white'], 3) + rect(x, F - 44, 46, 6, C['off'], 3)
    s += line(x + 23, F - 34, x + 23, F - 4, C['line'], 1.5) + rect(x + 16, F - 24, 3, 8, C['metal'], 1.5) + rect(x + 27, F - 24, 3, 8, C['metal'], 1.5)
    s += ell(x + 23, F - 46, 20, 5, C['off']) + ell(x + 23, F - 47, 16, 3.2, C['line'])
    s += path(f'M{x+34} {F-46} L{x+34} {F-62} Q{x+34} {F-68} {x+28} {F-68} L{x+22} {F-68}', stroke=C['metalD'], w=3.4)
    s += rect(x + 6, F - 92, 34, 30, C['white'], 4, f'stroke="{C["line"]}" stroke-width="2"')
    return s


def door_closed():
    return (rect(104, F - 112, 44, 112, C['woodD'], 2) + rect(108, F - 108, 36, 108, C['wood'], 2)
            + rect(113, F - 100, 26, 34, C['woodD'], 2, 'opacity="0.35"') + rect(113, F - 58, 26, 46, C['woodD'], 2, 'opacity="0.35"')
            + rect(110, F - 66, 6, 4, C['metalD'], 2))


# ---------------------------------------------------------------- v3: one scene per service, no repeats
def lying_fixed(x, hand, L, held='wrench', angle=-60):
    """Lying on the back under a basin: the head is turned so the face looks up at the pipe."""
    hx, hy = hand
    o = [path(f'M{x} {F-9} L{x-16} {F-30} L{x-30} {F-5}', stroke=L['overS'], w=10) + ell(x - 34, F - 3, 7, 3.4, C['shoe'])]
    o.append(path(f'M{x+2} {F-8} L{x-10} {F-26} L{x-20} {F-4}', stroke=L['over'], w=10) + ell(x - 24, F - 2, 7, 3.4, C['shoe']))
    o.append(rect(x - 4, F - 20, 40, 18, L['shirt'], 8))
    o.append(rect(x - 4, F - 20, 20, 18, L['over'], 6))
    o.append(rect(x + 14, F - 18, 3, 14, L['over'], 1))
    o.append(rect(x + 34, F - 15, 6, 8, L['skinS'], 2))
    hxc, hyc = x + 48, F - 12
    # Face turned up, crown of the head pointing away from the body (a mirror-rotation of the upright head).
    o.append(f'<g transform="translate({hxc} {hyc}) matrix(0 -1 -1 0 0 0) translate({-hxc} {-hyc})">{head(hxc, hyc, L)}</g>')
    o.append(arm(x + 28, F - 16, hx, hy, L['shirt']))
    o.append(tool(held, hx, hy, angle))
    o.append(circ(hx, hy, 4.4, C['glove']))
    return ''.join(o)


def stool(x, h=26):
    return rect(x - 16, F - h, 32, 6, C['woodD'], 2) + line(x - 12, F - h + 6, x - 14, F, C['woodD'], 3) + line(x + 12, F - h + 6, x + 14, F, C['woodD'], 3)


def clipboard(x, y, w=40, h=52):
    o = rect(x, y, w, h, C['woodD'], 5) + rect(x + 4, y + 6, w - 8, h - 10, C['white'], 3) + rect(x + w / 2 - 8, y - 3, 16, 8, C['metalD'], 3)
    for i in range(3):
        yy = y + 16 + i * 11
        o += path(f'M{x+8} {yy} L{x+11} {yy+3} L{x+16} {yy-3}', stroke=C['green'], w=2) + line(x + 20, yy, x + w - 8, yy, C['line'], 2)
    return o


def snowflake(x, y, r, c='#FFFFFF'):
    return ''.join(line(x - r * a, y - r * b, x + r * a, y + r * b, c, 1.8) for a, b in [(1, 0), (0.5, 0.87), (0.5, -0.87)])


def scene_v3(kind):
    L0, L1, L2 = LOOKS
    if kind == 'plumbing':
        t = backdrop('blob') + rect(92, 18, 64, 124, C['wall'], 0, 'opacity="0.6"')
        t += rect(96, F - 82, 52, 26, C['white'], 4) + ell(122, F - 82, 24, 5, C['off']) + ell(122, F - 83, 19, 3.4, C['line'])
        t += path(f'M134 {F-82} L134 {F-96} Q134 {F-101} 128 {F-101} L122 {F-101}', stroke=C['metalD'], w=3.4)
        t += path(f'M118 {F-56} L118 {F-44} Q118 {F-36} 126 {F-36} Q134 {F-36} 134 {F-44} L134 {F-48} L152 {F-48}', stroke=C['metal'], w=5)
        return t + lying_fixed(50, (116, F - 44), L0) + toolbox(12)
    if kind == 'electrical':  # trade: bulb, plug and screwdriver on a card
        t = backdrop('card') + circ(62, 64, 24, C['yellow'], 'opacity="0.25"') + circ(62, 60, 16, C['yellow']) + rect(54, 74, 16, 12, C['metalD'], 3) + rect(56, 86, 12, 4, C['dark'], 2)
        t += path('M57 58 Q62 50 67 58', stroke='#E0A92E', w=2)
        t += rect(96, 78, 26, 22, C['navy'], 6) + rect(102, 70, 4, 9, C['metalD'], 1) + rect(112, 70, 4, 9, C['metalD'], 1) + path('M109 100 Q110 124 84 126', stroke=C['navy'], w=4)
        t += path('M124 34 L114 54 L122 54 L112 74', stroke=C['coral'], w=4) + big_screwdriver(30, 118, -10) + sparkle(36, 34, 5)
        return t
    if kind == 'flush':  # cistern cut-away with float valve
        t = backdrop('arch') + rect(40, 30, 80, 70, C['white'], 8, f'stroke="{C["line"]}" stroke-width="2.4"') + rect(46, 58, 68, 36, C['water'], 4, 'opacity="0.55"')
        t += line(60, 40, 60, 90, C['metalD'], 4) + line(60, 58, 92, 58, C['metalD'], 2.4) + circ(98, 58, 7, C['coral'])
        t += rect(84, 22, 30, 10, C['off'], 4) + circ(99, 27, 4, C['metal'])
        t += path(f'M66 100 L66 {F-6} L100 {F-6}', stroke=C['metal'], w=5) + big_wrench(112, 120, -150, 0.8) + sparkle(132, 42, 5)
        return t
    if kind == 'jetspray':
        t = backdrop('circle') + rect(30, 56, 22, 18, C['white'], 4, f'stroke="{C["line"]}" stroke-width="2"') + circ(41, 65, 4, C['metalD'])
        t += path('M41 74 Q40 110 70 110 Q96 110 98 84', stroke=C['metalD'], w=3)
        t += f'<g transform="rotate(-30 102 76)">' + rect(92, 70, 26, 10, C['metal'], 5) + rect(112, 68, 8, 14, C['white'], 3) + '</g>'
        t += ''.join(line(118 + i * 2, 60 - i * 4, 132 + i * 3, 46 - i * 6, C['water'], 2) for i in range(3))
        t += path(f'M78 {F-34} L136 {F-34} Q132 {F-10} 112 {F-8} L112 {F} L96 {F} L98 {F-10} Q80 {F-14} 78 {F-34} Z', C['white'], extra=f'stroke="{C["line"]}" stroke-width="2"')
        return t + sparkle(138, 92, 4)
    if kind == 'geyserInstall':  # kneeling to connect the inlet pipes of a new geyser
        t = backdrop('card') + rect(98, 20, 44, 62, C['white'], 18, f'stroke="{C["line"]}" stroke-width="2"') + rect(98, 42, 44, 8, C['coral']) + circ(120, 64, 5, C['off'])
        t += path(f'M110 82 L110 {F-36} L96 {F-36} M130 82 L130 {F-20} L150 {F-20}', stroke=C['metal'], w=4) + circ(110, F - 52, 4, C['coral']) + circ(130, F - 52, 4, C['waterD'])
        t += sparkle(148, 24, 5) + toolbox(14)
        return t + person(70, (104, F - 38), L1, pose='kneel', held='wrench', angle=-20)
    if kind == 'drain':  # crouching at a floor drain with a drain snake
        t = backdrop('arch') + ell(110, F - 2, 30, 5, C['water'], 'opacity="0.6"') + rect(100, F - 6, 22, 6, C['metalD'], 2) + ''.join(line(103 + i * 4, F - 6, 103 + i * 4, F, C['dark'], 1) for i in range(5))
        t += path(f'M98 {F-34} Q120 {F-40} 112 {F-6}', stroke=C['coral'], w=2.6) + drops([(132, F - 16), (140, F - 10)])
        return t + person(62, (96, F - 36), L0, pose='kneel', held='none')
    if kind == 'wastePipe':  # open cabinet, P-trap leaking into a bowl
        t = backdrop('circle') + rect(30, 40, 102, 14, C['white'], 4) + ell(81, 40, 30, 5, C['off'])
        t += rect(30, 54, 102, 80, '#EFE6E4', 4) + rect(22, 54, 14, 80, C['white'], 3) + rect(126, 54, 14, 80, C['white'], 3)
        t += path('M81 54 L81 80 Q81 96 96 96 Q110 96 110 80 L110 74 L126 74', stroke=C['metal'], w=7) + rect(76, 68, 10, 8, C['metalD'], 2)
        t += drops([(96, 106), (96, 116)], C['water'], 1.3) + path('M80 124 L112 124 L108 134 L84 134 Z', C['coral'])
        return t
    if kind == 'fanInstall':  # new fan seen from below with its mounting plate
        t = backdrop('circle') + circ(81, 72, 9, C['white'], f'stroke="{C["line"]}" stroke-width="2"') + circ(81, 72, 4, C['coral'])
        for a in (0, 120, 240):
            t += f'<g transform="rotate({a} 81 72)">' + path('M81 63 Q76 36 84 18 Q94 38 86 63 Z', C['wood']) + '</g>'
        t += rect(66, 108, 30, 6, C['metalD'], 3) + rect(76, 114, 10, 12, C['metal'], 2) + big_screwdriver(104, 126, -20) + sparkle(130, 34, 6) + sparkle(34, 112, 4)
        return t
    if kind == 'switchboard':  # standing at a long switchboard
        t = backdrop('blob') + rect(96, F - 82, 52, 30, C['white'], 5, f'stroke="{C["line"]}" stroke-width="2"')
        t += ''.join(rect(101 + i * 8, F - 76, 6, 10, [C['navy'], C['coral']][i % 2], 1.5) for i in range(5)) + circ(108, F - 59, 2.6, C['dark']) + circ(116, F - 59, 2.6, C['dark']) + circ(136, F - 59, 2.6, C['dark'])
        return t + person(62, (98, F - 70), L1, held='screwdriver', angle=-5)
    if kind == 'noPower':  # dark room, torch beam on the switchboard
        t = rect(18, 22, 126, 120, C['navy'], 26) + circ(48, 46, 10, '#F8E7B5') + circ(52, 43, 9, C['navy'])
        t += path(f'M98 {F-74} L150 {F-104} L150 {F-46} Z', C['yellow'], extra='opacity="0.35"') + rect(126, F - 84, 20, 26, C['white'], 3) + rect(131, F - 78, 4, 8, C['coral'], 1) + rect(138, F - 78, 4, 8, C['coral'], 1)
        return t + person(62, (98, F - 74), L2, held='none') + rect(94, F - 78, 12, 8, C['dark'], 3)
    if kind == 'curtain':  # on a stool fixing a curtain rod
        t = backdrop('arch') + rect(96, 34, 50, 70, '#DCEEF8', 4) + line(121, 34, 121, 104, C['white'], 3) + line(96, 69, 146, 69, C['white'], 3)
        t += line(88, 28, 152, 28, C['woodD'], 3.4) + path('M90 30 L104 30 L102 120 L92 120 Z', C['coral']) + path('M140 30 L154 30 L154 120 L144 120 Z', C['coral'])
        return t + stool(60) + person(58, (90, 28), L0, held='screwdriver', angle=-60, f=F - 26)
    if kind == 'bed':  # bed frame with slats, allen key and screws
        t = backdrop('card') + rect(24, 78, 112, 12, C['wood'], 3) + rect(24, 46, 12, 70, C['woodD'], 3) + rect(130, 66, 10, 50, C['woodD'], 3)
        t += ''.join(rect(40 + i * 18, 70, 12, 8, C['woodD'], 2) for i in range(5)) + rect(36, 90, 94, 4, C['woodD'], 1)
        t += path('M70 116 L96 116 L96 106', stroke=C['metalD'], w=4) + ''.join(circ(x, 126, 2.6, C['metalD']) for x in (110, 118, 126)) + sparkle(130, 34, 5)
        return t
    if kind == 'shelf':
        t = backdrop('blob') + rect(118, F - 98, 5, 12, C['metalD'], 1) + rect(146, F - 98, 5, 12, C['metalD'], 1)
        t += rect(112, F - 112, 10, 14, C['coral'], 2) + circ(140, F - 104, 6, C['green'])
        p = person(66, (98, F - 62), L0, held='none', back_hand=(52, F - 62))
        return t + p + rect(24, F - 68, 104, 9, C['wood'], 3) + line(28, F - 64, 124, F - 64, C['woodD'], 1)
    if kind == 'silicone':  # silicone gun running a bead along the tub edge
        t = backdrop('circle') + ''.join(rect(24 + c * 28, 26 + r * 28, 26, 26, [C['white'], '#FBEDEA'][(r + c) % 2], 3) for r in range(2) for c in range(4))
        t += rect(20, 86, 122, 40, C['white'], 10, f'stroke="{C["line"]}" stroke-width="2"') + line(24, 86, 84, 86, C['off'], 4)
        t += f'<g transform="rotate(-24 104 74)">' + rect(80, 66, 50, 14, C['coral'], 4) + rect(70, 70, 12, 6, C['white'], 2) + rect(118, 78, 8, 18, C['navy'], 3) + line(130, 73, 142, 73, C['metalD'], 3) + '</g>'
        return t + sparkle(36, 112, 4)
    if kind == 'leakCheck':  # magnifier on a damp patch
        t = backdrop('card') + rect(92, 18, 62, F - 18, C['wall']) + ell(128, 64, 16, 13, '#D9C7B9') + drops([(128, 86), (134, 98)])
        p = person(62, (110, F - 82), L1, held='none')
        mag = circ(122, F - 86, 11, 'none', f'stroke="{C["navy"]}" stroke-width="3.4"') + circ(122, F - 86, 9, C['white'], 'opacity="0.35"') + line(114, F - 78, 108, F - 72, C['navy'], 4)
        return t + p + mag
    if kind == 'elecCheck':  # multimeter at a socket, clipboard on the floor
        t = backdrop('arch') + rect(110, F - 64, 28, 24, C['white'], 5, f'stroke="{C["line"]}" stroke-width="2"') + circ(119, F - 52, 3, C['dark']) + circ(129, F - 52, 3, C['dark'])
        t += rect(96, F - 54, 14, 20, C['yellow'], 3) + rect(99, F - 50, 8, 6, C['dark'], 1) + path(f'M104 {F-34} Q110 {F-20} 120 {F-48}', stroke=C['coral'], w=1.8)
        return mirror(t + person(58, (98, F - 44), L2, pose='kneel', held='none'))
    if kind == 'plumbCheck':  # clipboard checklist, wrench and a drop
        return backdrop('circle') + clipboard(48, 34, 56, 80) + big_wrench(30, 128, -20, 0.9) + drops([(124, 60)], C['water'], 2.4) + sparkle(132, 100, 5)
    if kind == 'toolbox':  # banner: open toolbox
        t = backdrop('circle') + rect(30, 80, 100, 50, C['coral'], 6) + rect(30, 80, 100, 12, C['coralS'], 6) + path('M62 80 L62 70 L98 70 L98 80', stroke=C['dark'], w=4)
        t += big_wrench(44, 76, -60, 0.8) + big_screwdriver(84, 74, -100) + f'<g transform="rotate(-20 112 60)">' + rect(104, 40, 10, 40, C['woodD'], 3) + rect(96, 34, 26, 12, C['metalD'], 3) + '</g>'
        return t + sparkle(132, 40, 5) + sparkle(28, 50, 4)
    if kind == 'winter':  # banner: geyser glowing with snowflakes
        t = rect(18, 22, 126, 118, '#E7EEF6', 26) + rect(56, 34, 50, 78, C['white'], 22, f'stroke="{C["line"]}" stroke-width="2"') + rect(56, 60, 50, 9, C['coral']) + circ(81, 86, 9, C['off']) + line(81, 86, 86, 81, C['coral'], 2)
        t += path('M70 112 L70 128 M92 112 L92 128', stroke=C['metalD'], w=4) + circ(81, 76, 40, C['yellow'], 'opacity="0.12"')
        return t + snowflake(34, 44, 7, C['waterD']) + snowflake(128, 36, 6, C['waterD']) + snowflake(132, 112, 5, C['waterD']) + snowflake(30, 108, 4, C['waterD'])
    if kind == 'summer':  # banner: fan and sun
        t = backdrop('card') + circ(122, 44, 14, C['yellow']) + ''.join(line(122 + 20 * a, 44 + 20 * b, 122 + 26 * a, 44 + 26 * b, C['yellow'], 3) for a, b in [(1, 0), (-1, 0), (0, 1), (0, -1), (0.7, 0.7), (-0.7, 0.7), (0.7, -0.7), (-0.7, -0.7)])
        t += line(62, 22, 62, 66, C['dark'], 3) + ell(62, 70, 9, 6, C['white'], f'stroke="{C["line"]}" stroke-width="2"')
        t += path('M53 70 Q26 66 14 76 Q36 80 53 74 Z', C['wood']) + path('M71 70 Q98 66 110 76 Q88 80 71 74 Z', C['woodD'])
        t += ''.join(path(f'M{x} 100 Q{x+6} 94 {x+12} 100 Q{x+18} 106 {x+24} 100', stroke=C['water'], w=2.4) for x in (40, 70))
        return t
    if kind == 'monsoon':  # banner: umbrella over a roof in the rain
        t = rect(18, 22, 126, 118, '#E7EEF6', 26) + path('M36 128 L36 96 L81 66 L126 96 L126 128 Z', C['white']) + path('M30 98 L81 62 L132 98', stroke=C['coralS'], w=6)
        t += rect(70, 104, 22, 24, C['wood'], 3) + path('M40 56 Q81 8 122 56 Z', C['coral']) + path('M81 18 L81 60', stroke=C['dark'], w=2.4)
        t += ''.join(line(x, y, x - 4, y + 9, C['waterD'], 2) for x, y in [(30, 34), (50, 24), (140, 40), (120, 28), (140, 70), (24, 70)])
        return t
    return None


ALIASES = {  # older scene names that keep their v2 drawing
    'tap': 'tap', 'sink': 'sink', 'toilet': 'toilet', 'geyser': 'geyser', 'pump': 'pump', 'pipe': 'pipe', 'fan': 'fan',
    'socket': 'socket', 'power': 'power', 'bulb': 'bulb', 'tv': 'tv', 'inverter': 'inverter', 'bell': 'bell', 'lock': 'lock',
    'door': 'door', 'drill': 'drill', 'tiles': 'tiles', 'carpentry': 'carpentry', 'waterproofing': 'waterproofing', 'cleaning': 'cleaning',
}


def scene_all(kind):
    s = scene_v3(kind)
    return s if s is not None else scene(ALIASES[kind])


KINDS = [
    # trades
    'plumbing', 'electrical', 'carpentry', 'waterproofing', 'cleaning',
    # plumbing services
    'tap', 'sink', 'toilet', 'flush', 'jetspray', 'geyserInstall', 'geyser', 'drain', 'pump', 'pipe', 'wastePipe', 'plumbCheck',
    # electrical services
    'fan', 'fanInstall', 'socket', 'switchboard', 'power', 'bulb', 'noPower', 'tv', 'inverter', 'bell', 'elecCheck',
    # carpentry services
    'lock', 'door', 'curtain', 'shelf', 'bed', 'drill',
    # waterproofing services
    'tiles', 'silicone', 'leakCheck',
    # home banners
    'toolbox', 'winter', 'summer', 'monsoon',
]


def svg(kind):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 6 150 140">{scene_all(kind)}</svg>'


if __name__ == '__main__':
    html_out, ts_out = sys.argv[1], sys.argv[2]
    cells = ''.join(f'<figure>{svg(k)}<figcaption>{k}</figcaption></figure>' for k in KINDS)
    with open(html_out, 'w', encoding='utf-8') as fh:
        fh.write('<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font:12px sans-serif;background:#F1F1F1;margin:8px}'
                 '.g{display:grid;grid-template-columns:repeat(7,104px);gap:5px}figure{margin:0;background:#fff;border-radius:12px;padding:3px}'
                 'figcaption{text-align:center;color:#555}</style></head>'
                 f'<body><div class="g">{cells}</div></body></html>')
    with open(ts_out, 'w', encoding='utf-8') as fh:
        fh.write('/* Generated by packages/ui/scripts/generate-service-scenes.py: original flat vector scenes, one per service. */\n')
        fh.write('export const SERVICE_SCENES = {\n')
        for k in KINDS:
            fh.write(f'  {k}: `{svg(k)}`,\n')
        fh.write('} as const;\n\nexport type ServiceArtKind = keyof typeof SERVICE_SCENES;\n')
    print('ok', len(KINDS))
