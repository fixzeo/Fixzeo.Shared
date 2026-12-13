"""Fixzeo service scenes: original flat vector art, one accent hue per picture with navy-clad technicians, mixed characters, poses and
object close-ups. Usage: python -I scenes2.py <preview.html> <ServiceScenes.ts>"""
import sys

F = 142
C = {
    'blob': '#E7EEF9', 'blob2': '#D3E0F3', 'floor': '#C5D2E6',
    'coral': '#2F5B9E', 'coralS': '#1D3B6F', 'coralL': '#A9C2EE', 'navy': '#13294B', 'navyS': '#0B1C38',
    'glove': '#F2B24C', 'shoe': '#141A26', 'hair': '#2B1E1E',
    'white': '#FFFFFF', 'off': '#EEF1F6', 'line': '#D8DFEA', 'metal': '#B9C1CC', 'metalD': '#8792A2',
    'water': '#7CC6EE', 'waterD': '#4FA9DC', 'wood': '#E3AA6E', 'woodD': '#C68A4E',
    'yellow': '#F6C343', 'green': '#4FB477', 'dark': '#1E2533', 'peach': '#8FB0E3', 'wall': '#F1F5FB',
}

# Three technicians in the same palette.
LOOKS = [
    dict(shirt=C['coral'], shirtS=C['coralS'], over=C['navy'], overS=C['navyS'], skin='#F2C8A0', skinS='#DDA77E', hair='cap'),
    dict(shirt=C['navy'], shirtS=C['navyS'], over=C['coral'], overS=C['coralS'], skin='#C98E66', skinS='#A8704C', hair='pony'),
    dict(shirt=C['peach'], shirtS='#6E92CC', over=C['navy'], overS=C['navyS'], skin='#8D5B3E', skinS='#6E432C', hair='curly'),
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
        t = backdrop('arch') + rect(98, F - 106, 46, 58, '#E4E9F1', 4) + rect(102, F - 100, 38, 46, C['white'], 3)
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
        body += ''.join(line(106 + i * 6, F - 18, 106 + i * 6, F - 6, '#13294B', 2) for i in range(5))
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
        body = backdrop('blob') + rect(98, F - 104, 46, 56, '#E4E9F1', 4) + rect(102, F - 98, 38, 44, C['white'], 3)
        body += ''.join(rect(106 + i * 8, F - 92, 5, 12, [C['coral'], C['green']][i % 2], 1.5) for i in range(4)) + ''.join(rect(106 + i * 8, F - 74, 5, 12, [C['green'], C['coral']][i % 2], 1.5) for i in range(4))
        return mirror(body + person(62, (104, F - 82), L0, held='screwdriver', angle=-10))
    if kind == 'tv':  # lifting the TV with both hands
        t = backdrop('arch') + rect(108, F - 32, 44, 32, C['wood'], 3) + rect(108, F - 32, 44, 5, C['woodD'], 3)
        p = person(58, (98, F - 100), L1, held='none', back_hand=(44, F - 100))
        tv = rect(32, F - 134, 76, 38, C['dark'], 4) + rect(36, F - 130, 68, 30, '#3A4458', 2) + path(f'M42 {F-122} L62 {F-122}', stroke='#5F6B80', w=3)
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
        t = backdrop('card') + ''.join(rect(30 + c * 26, 30 + r * 26, 24, 24, [C['white'], '#EAF0F9'][(r + c) % 2], 3) for r in range(3) for c in range(4))
        t += rect(78, 56, 24, 24, C['peach'], 3, 'opacity="0.7"')
        t += f'<g transform="rotate(-18 100 112)">' + rect(80, 104, 44, 12, C['metal'], 3) + rect(94, 92, 16, 12, C['coral'], 4) + '</g>'
        t += path(f'M30 {F-24} L58 {F-24} L54 {F} L34 {F} Z', C['navy']) + ell(44, F - 24, 14, 3.4, '#E2E7EE') + sparkle(130, 34, 5)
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
        t += rect(30, 54, 102, 80, '#E9EDF3', 4) + rect(22, 54, 14, 80, C['white'], 3) + rect(126, 54, 14, 80, C['white'], 3)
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
        t = backdrop('circle') + ''.join(rect(24 + c * 28, 26 + r * 28, 26, 26, [C['white'], '#EAF0F9'][(r + c) % 2], 3) for r in range(2) for c in range(4))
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


# ---------------------------------------------------------------- v4: WorkLife catalogue (object close-ups)
BOX, BOXD, GLASS, TILE = '#EBCB9F', '#D2A877', '#DCEEF8', '#FFFFFF'


def allen_key(x, y, s=1.0):
    return f'<g transform="translate({x} {y}) scale({s})">' + path('M0 0 L22 0 L22 -9', stroke=C['metalD'], w=3.6) + '</g>'


def screws(x, y, n=3):
    return ''.join(circ(x + i * 7, y, 2.4, C['metalD']) + line(x + i * 7 - 1.4, y, x + i * 7 + 1.4, y, C['white'], 0.8) for i in range(n))


def tiles(x0, y0, cols, rows, size=24, alt='#EAF0F9'):
    return ''.join(rect(x0 + c * size, y0 + r * size, size - 2, size - 2, [TILE, alt][(r + c) % 2], 3) for r in range(rows) for c in range(cols))


def hammer(x, y, angle=-30):
    return (f'<g transform="translate({x} {y}) rotate({angle})">' + rect(-2.5, 0, 5, 30, C['woodD'], 2)
            + rect(-10, -6, 20, 8, C['metalD'], 2) + rect(6, -6, 6, 8, C['navy'], 2) + '</g>')


def glow(cx, cy, r, op=0.28):
    return circ(cx, cy, r, C['yellow'], f'opacity="{op}"')


def scene_v4(kind):
    if kind == 'furniture_assembly':  # trade: open flat-pack box, assembled cabinet, allen key
        t = backdrop('circle')
        t += rect(84, 58, 52, 76, C['woodD'], 4) + rect(88, 62, 21, 68, C['wood'], 2) + rect(111, 62, 21, 68, C['wood'], 2)
        t += rect(104, 90, 3, 10, C['metalD'], 1.5) + rect(113, 90, 3, 10, C['metalD'], 1.5) + rect(88, 132, 6, 6, C['woodD'], 1) + rect(126, 132, 6, 6, C['woodD'], 1)
        t += rect(26, 86, 8, 46, C['wood'], 2, 'transform="rotate(-12 30 110)"') + rect(38, 80, 8, 52, C['woodD'], 2, 'transform="rotate(-4 42 106)"')
        t += rect(20, 100, 56, 38, BOX, 3) + path('M20 100 L8 88 L40 88 L48 100 Z', BOXD) + path('M76 100 L84 86 L56 86 L50 100 Z', BOXD)
        t += rect(40, 112, 18, 8, C['white'], 2, 'opacity="0.7"') + line(42, 116, 56, 116, C['line'], 1.5)
        return t + allen_key(52, 140, 1.0) + screws(86, 142) + sparkle(134, 34, 5) + sparkle(30, 50, 4)
    if kind == 'wardrobe':
        t = backdrop('arch') + rect(40, 34, 80, 104, C['woodD'], 4) + rect(36, 30, 88, 8, C['woodD'], 3)
        t += rect(44, 40, 35, 94, C['wood'], 2) + rect(81, 40, 35, 94, C['wood'], 2)
        t += rect(48, 44, 27, 50, C['woodD'], 2, 'opacity="0.25"') + rect(85, 44, 27, 50, C['woodD'], 2, 'opacity="0.25"')
        t += rect(73, 80, 3, 14, C['metalD'], 1.5) + rect(84, 80, 3, 14, C['metalD'], 1.5)
        t += rect(46, 138, 6, 5, C['dark'], 1) + rect(108, 138, 6, 5, C['dark'], 1)
        return t + allen_key(126, 140, 0.9) + big_screwdriver(130, 112, -60) + sparkle(138, 40, 5)
    if kind == 'sofa':
        t = backdrop('blob') + rect(30, 70, 102, 40, C['coral'], 12) + rect(36, 76, 44, 30, C['coralL'], 8, 'opacity="0.55"') + rect(82, 76, 44, 30, C['coralL'], 8, 'opacity="0.55"')
        t += rect(20, 84, 18, 44, C['coralS'], 9) + rect(124, 84, 18, 44, C['coralS'], 9)
        t += rect(34, 102, 94, 22, C['coral'], 7) + line(81, 104, 81, 122, C['coralS'], 1.6)
        t += rect(98, 78, 20, 18, C['navy'], 5, 'transform="rotate(14 108 87)"')
        t += rect(28, 128, 5, 10, C['woodD'], 1.5) + rect(129, 128, 5, 10, C['woodD'], 1.5)
        return t + allen_key(60, 141, 0.9) + sparkle(136, 40, 5)
    if kind == 'dining':
        t = backdrop('card') + ell(81, 64, 13, 4, C['white']) + rect(76, 48, 10, 16, C['green'], 4) + circ(76, 46, 5, C['green']) + circ(86, 44, 5, C['green'])
        t += rect(36, 70, 90, 8, C['wood'], 3) + rect(44, 78, 6, 58, C['woodD'], 2) + rect(112, 78, 6, 58, C['woodD'], 2)
        for x, d in ((22, 1), (140, -1)):
            t += rect(x - 3, 54, 6, 82, C['woodD'], 2) + rect(min(x, x + 26 * d), 96, 26, 6, C['wood'], 2) + rect(x + 22 * d - 2.5, 102, 5, 34, C['woodD'], 2)
            t += rect(min(x, x + 8 * d) + (0 if d > 0 else 0), 60, 8, 30, C['coral'], 3, f'transform="translate({2 * d} 0)"')
        return t + sparkle(132, 36, 5)
    if kind == 'officeChair':
        t = backdrop('circle') + rect(58, 26, 46, 58, C['navy'], 16) + rect(64, 34, 34, 42, C['navyS'], 12, 'opacity="0.45"')
        t += path('M50 78 L50 92 L60 92', stroke=C['dark'], w=4) + path('M112 78 L112 92 L102 92', stroke=C['dark'], w=4)
        t += rect(52, 88, 58, 13, C['navyS'], 6) + rect(78, 101, 6, 20, C['metalD'], 2)
        t += path('M81 121 L52 130 M81 121 L110 130 M81 121 L81 132', stroke=C['dark'], w=4)
        t += ''.join(circ(x, y, 4, C['shoe']) for x, y in ((52, 133), (110, 133), (81, 135)))
        return t + allen_key(118, 140, 0.9) + screws(24, 132) + sparkle(132, 34, 5)
    if kind == 'studyTable':
        t = backdrop('blob') + rect(20, 80, 122, 8, C['wood'], 3) + rect(26, 88, 38, 50, C['woodD'], 3)
        t += rect(30, 92, 30, 20, C['wood'], 2) + rect(30, 115, 30, 20, C['wood'], 2) + rect(41, 100, 8, 3, C['metalD'], 1.5) + rect(41, 123, 8, 3, C['metalD'], 1.5)
        t += rect(130, 88, 6, 50, C['woodD'], 2)
        t += path('M78 80 L84 56 L118 56 L112 80 Z', C['dark']) + path('M82 78 L87 59 L115 59 L110 78 Z', '#5B6C8F') + rect(70, 78, 50, 3, C['metalD'], 1.5)
        t += path('M132 80 L132 70 L120 48 L128 40', stroke=C['coral'], w=3) + path('M122 36 L138 36 L134 46 L126 46 Z', C['coral']) + glow(130, 52, 10, 0.3)
        return t + sparkle(30, 44, 4)
    if kind == 'cctv':
        t = backdrop('arch') + rect(120, 34, 12, 22, C['metalD'], 3) + path('M126 46 L106 52', stroke=C['metalD'], w=5)
        t += f'<g transform="rotate(14 84 52)">' + rect(52, 40, 60, 26, C['white'], 8, f'stroke="{C["line"]}" stroke-width="2"') + rect(52, 58, 60, 8, C['coral'], 4)
        t += rect(44, 42, 12, 22, C['off'], 5) + circ(50, 53, 6, C['dark']) + circ(48, 51, 2, C['white']) + circ(104, 47, 2.4, C['coralS']) + '</g>'
        t += ''.join(path(f'M{32 - i * 6} {40 - i * 6} Q{22 - i * 9} {54} {32 - i * 6} {68 + i * 6}', stroke=C['yellow'], w=2.4) for i in range(2))
        t += rect(36, 84, 36, 54, C['navy'], 7) + rect(40, 90, 28, 38, GLASS, 3) + path('M44 116 L54 106 L64 116 L64 126 L44 126 Z', C['coral']) + rect(51, 118, 6, 8, C['white'], 1)
        t += circ(54, 133, 2, C['metal'])
        return t + sparkle(132, 120, 4)
    if kind == 'chandelier':
        t = backdrop('circle') + line(81, 8, 81, 44, C['metalD'], 2.4) + ell(81, 48, 10, 6, C['yellow'])
        t += path('M81 52 Q81 74 60 74 Q44 74 40 62 M81 52 Q81 74 102 74 Q118 74 122 62 M81 52 L81 84', stroke=C['glove'], w=3)
        for x, y in ((40, 58), (122, 58), (81, 80), (58, 70), (104, 70)):
            t += glow(x, y - 6, 9, 0.3) + rect(x - 3, y - 4, 6, 8, C['white'], 1.5) + path(f'M{x} {y-13} Q{x+4} {y-8} {x} {y-5} Q{x-4} {y-8} {x} {y-13} Z', C['yellow'])
        t += ''.join(path(f'M{x} {y} L{x+3} {y+6} L{x} {y+12} L{x-3} {y+6} Z', GLASS, extra=f'stroke="{C["waterD"]}" stroke-width="0.8"') for x, y in ((50, 78), (68, 86), (94, 86), (112, 78), (81, 94)))
        return t + sparkle(132, 30, 5) + sparkle(30, 112, 4)
    if kind == 'tubelight':
        t = backdrop('card') + ell(81, 76, 60, 22, C['yellow'], 'opacity="0.22"')
        t += rect(26, 48, 110, 14, C['white'], 7, f'stroke="{C["line"]}" stroke-width="2"') + rect(32, 51, 98, 8, '#FFF6D8', 4) + rect(22, 50, 8, 10, C['metalD'], 2) + rect(132, 50, 8, 10, C['metalD'], 2)
        t += ''.join(line(40 + i * 20, 70, 36 + i * 20, 82, C['yellow'], 2.2) for i in range(5))
        t += rect(104, 100, 28, 30, C['white'], 4, f'stroke="{C["line"]}" stroke-width="2"') + rect(110, 108, 7, 14, C['coral'], 2) + rect(120, 108, 7, 14, C['off'], 2)
        return t + big_screwdriver(40, 132, -20) + sparkle(30, 34, 4)
    if kind == 'exhaust':
        t = backdrop('card') + tiles(22, 26, 5, 5, 24)
        t += circ(81, 76, 36, C['white'], f'stroke="{C["line"]}" stroke-width="3"') + circ(81, 76, 30, C['off'])
        t += ''.join(f'<g transform="rotate({a} 81 76)">' + path('M81 76 Q72 58 81 48 Q92 58 81 76 Z', C['metal']) + '</g>' for a in (0, 90, 180, 270))
        t += circ(81, 76, 6, C['coral'])
        t += ''.join(path(f'M124 {60 + i * 12} q6 -4 12 0 t12 0', stroke=C['metalD'], w=2) for i in range(3))
        return t
    if kind == 'shower':
        t = backdrop('card') + tiles(22, 26, 5, 5, 24)
        t += path('M120 26 L120 40 Q120 46 114 46 L96 46', stroke=C['metalD'], w=4) + rect(124, 86, 14, 14, C['metalD'], 7) + rect(128, 90, 6, 6, C['white'], 3)
        t += f'<g transform="rotate(-18 84 50)">' + ell(84, 50, 20, 7, C['metal']) + ell(84, 54, 18, 4, C['metalD']) + '</g>'
        t += ''.join(line(70 + i * 7, 62, 60 + i * 9, 126, C['waterD'], 1.8) for i in range(5))
        return t + drops([(56, 120), (100, 132), (76, 136)], C['water']) + ell(80, 138, 34, 4, C['water'], 'opacity="0.5"')
    if kind == 'tank':
        t = backdrop('circle') + rect(14, 126, 134, 8, C['coralS'], 3)
        t += rect(46, 50, 64, 76, C['navy'], 12) + ell(78, 50, 32, 8, C['navyS']) + rect(68, 38, 20, 10, C['navyS'], 3)
        t += ''.join(rect(46, 64 + i * 16, 64, 3, C['navyS'], 1.5) for i in range(4)) + path('M110 112 L126 112 L126 126', stroke=C['metal'], w=5)
        t += rect(116, 40, 4, 72, C['woodD'], 2, 'transform="rotate(16 118 76)"') + rect(110, 104, 18, 10, C['coral'], 3, 'transform="rotate(16 119 109)"')
        t += circ(40, 44, 6, 'none', f'stroke="{C["water"]}" stroke-width="2"') + circ(30, 60, 4, 'none', f'stroke="{C["water"]}" stroke-width="2"') + circ(130, 30, 5, 'none', f'stroke="{C["water"]}" stroke-width="2"')
        return t + sparkle(60, 74, 5, C['white']) + sparkle(96, 96, 4, C['white'])
    if kind == 'washer':
        t = backdrop('arch') + rect(38, 46, 66, 92, C['white'], 9, f'stroke="{C["line"]}" stroke-width="2"') + rect(38, 46, 66, 18, C['off'], 9)
        t += circ(90, 55, 5, C['coral']) + rect(46, 52, 24, 6, C['navy'], 3)
        t += circ(71, 100, 24, C['metal']) + circ(71, 100, 19, GLASS) + path('M53 104 q9 -6 18 0 t18 0 L89 112 Q71 126 53 112 Z', C['water'])
        t += path('M104 62 L118 62 Q124 62 124 56 L124 44', stroke=C['metalD'], w=4) + path('M116 40 L132 40 L132 46 L124 46', stroke=C['metalD'], w=5)
        return t + ''.join(circ(x, y, r, 'none', f'stroke="{C["water"]}" stroke-width="1.6"') for x, y, r in ((122, 92, 5), (132, 78, 3.5), (26, 78, 4)))
    if kind == 'ro':
        t = backdrop('blob') + rect(54, 28, 52, 82, C['white'], 9, f'stroke="{C["line"]}" stroke-width="2"') + rect(54, 44, 52, 10, C['coral'])
        t += rect(66, 62, 28, 14, C['navy'], 3) + circ(73, 69, 2.4, C['green']) + rect(78, 67, 12, 3, C['water'], 1.5)
        t += path('M80 110 L80 116 L90 116', stroke=C['metalD'], w=4) + path('M106 40 L128 40 L128 22', stroke=C['water'], w=3)
        t += path('M82 124 L98 124 L96 142 L84 142 Z', GLASS, extra=f'stroke="{C["metalD"]}" stroke-width="1.5"') + rect(85, 130, 10, 11, C['water'], 1)
        return t + drops([(90, 120)], C['waterD']) + sparkle(130, 70, 5) + sparkle(34, 40, 4)
    if kind == 'mirror':
        t = backdrop('arch') + ell(81, 68, 32, 42, C['woodD']) + ell(81, 68, 26, 36, GLASS)
        t += line(66, 50, 78, 38, C['white'], 4) + line(70, 62, 90, 42, C['white'], 3)
        t += rect(40, 118, 82, 8, C['wood'], 3) + rect(46, 126, 6, 14, C['woodD'], 2) + rect(110, 126, 6, 14, C['woodD'], 2)
        t += rect(60, 108, 8, 10, C['coral'], 2) + rect(72, 112, 6, 6, C['peach'], 2) + circ(100, 112, 5, C['green'])
        return t + sparkle(124, 36, 5) + sparkle(40, 32, 4)
    if kind == 'window':
        t = backdrop('card') + rect(36, 28, 90, 96, C['woodD'], 4) + rect(42, 34, 37, 84, GLASS, 2) + rect(83, 34, 37, 84, GLASS, 2)
        t += line(42, 76, 79, 76, C['woodD'], 3) + line(50, 44, 64, 58, C['white'], 3)
        t += ''.join(line(83 + i * 5, 34, 83 + i * 5, 118, C['metalD'], 0.8) for i in range(8)) + ''.join(line(83, 34 + i * 6, 120, 34 + i * 6, C['metalD'], 0.8) for i in range(15))
        t += rect(30, 124, 102, 8, C['wood'], 3) + rect(100, 112, 10, 12, C['coral'], 2) + circ(105, 108, 6, C['green'])
        return t + sparkle(138, 34, 5)
    if kind == 'hanger':
        t = backdrop('arch') + rect(20, 18, 122, 6, C['off'], 2) + circ(50, 28, 5, C['metalD']) + circ(112, 28, 5, C['metalD'])
        t += line(50, 33, 50, 50, C['metalD'], 1.5) + line(112, 33, 112, 50, C['metalD'], 1.5) + ''.join(line(30, 50 + i * 6, 132, 50 + i * 6, C['metal'], 3) for i in range(2))
        shirt = lambda x, c, s: path(f'M{x} 58 L{x+8} 54 L{x+16} 58 L{x+22} 66 L{x+17} 70 L{x+16} 66 L{x+16} 96 L{x} 96 L{x} 66 L{x-1} 70 L{x-6} 66 Z', c) + line(x + 8, 56, x + 8, 96, s, 1)
        t += shirt(38, C['coral'], C['coralS']) + shirt(72, C['navy'], C['navyS']) + shirt(106, C['peach'], '#6E92CC')
        t += path('M132 56 L136 112 L130 112 Z', C['metalD']) + line(133, 70, 128, 72, C['metalD'], 2)
        return t + sparkle(30, 120, 4)
    if kind == 'frame':
        t = backdrop('blob') + rect(30, 34, 58, 44, C['woodD'], 3) + rect(35, 39, 48, 34, GLASS, 1)
        t += path('M35 73 L52 54 L64 66 L72 58 L83 73 Z', C['green']) + circ(74, 48, 5, C['yellow'])
        t += rect(98, 46, 34, 42, C['coral'], 3) + rect(103, 51, 24, 32, C['white'], 1) + circ(115, 63, 6, C['peach']) + path('M106 82 Q115 70 124 82 Z', C['peach'])
        t += path('M52 34 L59 24 L66 34', stroke=C['metalD'], w=1.5) + circ(59, 24, 2.4, C['dark']) + path('M108 46 L115 38 L122 46', stroke=C['metalD'], w=1.5) + circ(115, 38, 2.4, C['dark'])
        t += rect(32, 102, 70, 10, C['yellow'], 3) + rect(62, 104, 12, 6, '#DFF3E6', 3) + circ(68, 107, 2, C['green'])
        return t + hammer(120, 112, 40) + sparkle(138, 30, 4)
    if kind == 'mandir':
        t = backdrop('arch') + path('M44 58 L81 26 L118 58 Z', C['wood']) + path('M81 14 L81 26', stroke=C['glove'], w=3) + circ(81, 13, 3, C['glove'])
        t += rect(42, 58, 78, 68, C['wood'], 3) + path('M54 124 L54 84 Q54 68 81 68 Q108 68 108 84 L108 124 Z', '#FFF3EC')
        t += ''.join(circ(46 + i * 8.5, 60, 3.4, [C['glove'], '#F08A3E'][i % 2]) for i in range(9))
        t += path('M70 116 Q81 124 92 116 L90 112 L72 112 Z', C['coral']) + path('M81 98 Q86 104 81 110 Q76 104 81 98 Z', C['yellow']) + glow(81, 104, 12, 0.25)
        t += line(62, 70, 62, 86, C['glove'], 1.5) + path('M58 86 Q62 80 66 86 Z', C['glove']) + line(100, 70, 100, 86, C['glove'], 1.5) + path('M96 86 Q100 80 104 86 Z', C['glove'])
        t += rect(42, 126, 78, 12, C['woodD'], 3) + rect(76, 130, 10, 3, C['metal'], 1.5)
        return t + sparkle(134, 40, 5) + sparkle(26, 70, 4)
    if kind == 'kitchen':
        t = backdrop('card') + path('M66 22 L96 22 L104 40 L58 40 Z', C['navy']) + rect(76, 12, 10, 12, C['navyS'])
        t += rect(22, 26, 34, 34, C['white'], 3, f'stroke="{C["line"]}" stroke-width="1.5"') + rect(106, 26, 34, 34, C['white'], 3, f'stroke="{C["line"]}" stroke-width="1.5"')
        t += rect(36, 52, 6, 3, C['coral'], 1.5) + rect(120, 52, 6, 3, C['coral'], 1.5)
        t += rect(18, 86, 126, 8, C['dark'], 2) + rect(64, 82, 34, 4, C['metalD'], 1.5) + ell(72, 82, 6, 2, C['coral']) + ell(90, 82, 6, 2, C['coral'])
        t += ''.join(rect(20 + i * 31, 96, 29, 40, C['wood'], 2) + rect(31 + i * 31, 102, 8, 3, C['metalD'], 1.5) for i in range(4))
        t += rect(26, 70, 10, 16, C['coral'], 3) + rect(122, 72, 14, 14, C['green'], 4)
        return t
    if kind == 'ceiling':
        t = backdrop('card') + path('M18 22 L144 22 L144 44 L120 44 L120 52 L42 52 L42 44 L18 44 Z', C['white'], extra=f'stroke="{C["line"]}" stroke-width="1.5"')
        t += line(42, 48, 120, 48, C['coral'], 2) + path('M40 52 L22 120 L60 120 Z', C['yellow'], extra='opacity="0.18"') + path('M122 52 L102 120 L140 120 Z', C['yellow'], extra='opacity="0.18"')
        t += ''.join(rect(x - 6, 52, 12, 4, C['metalD'], 2) + circ(x, 57, 3, C['yellow']) for x in (40, 81, 122))
        return t + ladder(76, 64) + rect(92, 112, 26, 18, C['white'], 2, f'stroke="{C["line"]}" stroke-width="1.5"') + line(94, 120, 116, 120, C['line'], 1.5)
    if kind == 'cot':
        t = backdrop('blob') + line(81, 14, 81, 36, C['metalD'], 1.5) + path('M62 36 L100 36', stroke=C['metalD'], w=2)
        t += line(66, 36, 66, 46, C['metalD'], 1) + line(96, 36, 96, 48, C['metalD'], 1) + sparkle(66, 50, 5, C['yellow']) + circ(96, 52, 4, C['coral'])
        t += rect(26, 64, 8, 74, C['woodD'], 3) + rect(128, 64, 8, 74, C['woodD'], 3) + rect(30, 70, 102, 6, C['wood'], 2) + rect(30, 112, 102, 8, C['wood'], 2)
        t += rect(34, 104, 94, 8, C['coralL'], 3) + ''.join(rect(40 + i * 11, 76, 4, 36, C['wood'], 2) for i in range(8))
        return t + rect(32, 120, 98, 6, C['woodD'], 2) + sparkle(136, 30, 5)
    if kind == 'gym':
        t = backdrop('circle') + path('M30 120 L112 120 L128 104 L46 104 Z', C['dark']) + path('M36 117 L108 117 L120 107 L50 107 Z', '#4A5568')
        t += path('M114 108 L120 44', stroke=C['navy'], w=6) + rect(102, 34, 34, 18, C['navy'], 5) + rect(106, 38, 18, 9, '#5B6C8F', 2) + circ(129, 43, 2.4, C['green'])
        t += path('M110 54 L86 60', stroke=C['metalD'], w=4) + rect(26, 120, 10, 8, C['dark'], 2) + rect(106, 120, 10, 8, C['dark'], 2)
        t += rect(36, 128, 30, 6, C['metalD'], 3) + rect(30, 124, 8, 14, C['coral'], 3) + rect(64, 124, 8, 14, C['coral'], 3)
        return t + sparkle(34, 40, 5)
    if kind == 'bookshelf':
        t = backdrop('arch') + rect(44, 28, 74, 112, C['woodD'], 4) + rect(48, 32, 66, 104, C['wood'], 2)
        cols = [C['coral'], C['navy'], C['green'], C['yellow'], C['peach'], C['coralS'], C['metalD']]
        for r, y in enumerate((60, 94, 128)):
            t += rect(48, y, 66, 5, C['woodD'], 1)
            x = 52 + r * 2
            for i, h in enumerate((22, 18, 24, 16, 20)[: 5 - r % 2]):
                t += rect(x, y - h, 8, h, cols[(i + r * 2) % len(cols)], 1.5)
                x += 10
        t += rect(96, 112, 10, 16, C['coral'], 3) + circ(101, 108, 6, C['green'])
        return t + sparkle(132, 36, 5)
    if kind == 'tvUnit':
        t = backdrop('card') + rect(36, 26, 90, 54, C['dark'], 5) + rect(40, 30, 82, 46, '#5B6C8F', 3) + line(48, 38, 66, 38, C['white'], 3)
        t += rect(76, 80, 10, 10, C['dark'], 1) + rect(22, 96, 118, 34, C['wood'], 4) + rect(26, 100, 52, 26, C['woodD'], 2, 'opacity="0.35"') + rect(84, 100, 52, 26, C['woodD'], 2, 'opacity="0.35"')
        t += rect(48, 112, 10, 3, C['metalD'], 1.5) + rect(106, 112, 10, 3, C['metalD'], 1.5) + rect(28, 130, 6, 8, C['woodD'], 1) + rect(128, 130, 6, 8, C['woodD'], 1)
        t += rect(132, 62, 10, 34, C['navy'], 3) + circ(137, 72, 3, C['metal']) + circ(137, 84, 4, C['metal'])
        return t + sparkle(30, 40, 4)
    if kind == 'solar':
        t = backdrop('circle') + circ(124, 34, 12, C['yellow']) + ''.join(line(124 + 17 * a, 34 + 17 * b, 124 + 23 * a, 34 + 23 * b, C['yellow'], 2.4) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1), (0.7, 0.7), (-0.7, 0.7), (0.7, -0.7), (-0.7, -0.7)))
        t += path('M22 92 L44 52 L106 52 L84 92 Z', C['navy']) + ''.join(path(f'M{22 + i * 15.5} 92 L{44 + i * 15.5} 52', stroke=C['white'], w=1) for i in range(1, 4))
        t += line(33, 72, 95, 72, C['white'], 1) + line(54, 92, 58, 126, C['metalD'], 4) + line(76, 92, 80, 126, C['metalD'], 4)
        t += rect(104, 84, 28, 40, C['coral'], 6) + rect(110, 92, 16, 10, C['white'], 2) + path('M124 103 L121 110 L125 110 L121 117', stroke=C['yellow'], w=2)
        t += path('M118 124 Q118 140 96 138 L70 136', stroke=C['green'], w=3.6)
        return t
    if kind == 'smart':
        t = backdrop('blob') + rect(34, 50, 44, 82, C['navy'], 9) + rect(38, 58, 36, 64, C['white'], 4)
        t += rect(44, 66, 24, 12, C['green'], 6) + circ(62, 72, 4.4, C['white']) + rect(44, 86, 24, 12, C['off'], 6) + circ(50, 92, 4.4, C['metal']) + rect(44, 106, 24, 8, C['coralL'], 4)
        t += glow(114, 58, 22, 0.3) + circ(114, 58, 14, C['yellow']) + rect(108, 72, 12, 12, C['metalD'], 2) + line(114, 26, 114, 44, C['metalD'], 2)
        t += ''.join(path(f'M{84 + i * 7} {96 - i * 3} Q{94 + i * 8} {86 - i * 6} {100 + i * 6} {98 - i * 8}', stroke=C['coral'], w=2.4) for i in range(3))
        return t + sparkle(134, 110, 5)
    if kind == 'woodCheck':  # inspection: clipboard, plank and pencil
        t = backdrop('circle') + clipboard(46, 34, 56, 80)
        t += rect(96, 100, 52, 12, C['wood'], 3, 'transform="rotate(-24 122 106)"') + line(100, 112, 140, 94, C['woodD'], 1)
        t += rect(20, 112, 44, 6, C['yellow'], 2, 'transform="rotate(-30 42 115)"') + path('M60 103 L68 100 L63 108 Z', C['peach'])
        return t + allen_key(110, 132, 0.9) + sparkle(132, 40, 5)
    return None


ALIASES = {  # older scene names that keep their v2 drawing
    'tap': 'tap', 'sink': 'sink', 'toilet': 'toilet', 'geyser': 'geyser', 'pump': 'pump', 'pipe': 'pipe', 'fan': 'fan',
    'socket': 'socket', 'power': 'power', 'bulb': 'bulb', 'tv': 'tv', 'inverter': 'inverter', 'bell': 'bell', 'lock': 'lock',
    'door': 'door', 'drill': 'drill', 'tiles': 'tiles', 'carpentry': 'carpentry', 'waterproofing': 'waterproofing', 'cleaning': 'cleaning',
}


def scene_all(kind):
    s = scene_v4(kind)
    if s is not None:
        return s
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
    # WorkLife catalogue: furniture assembly trade and new services
    'furniture_assembly', 'wardrobe', 'sofa', 'dining', 'officeChair', 'studyTable', 'bookshelf', 'tvUnit', 'cot', 'gym',
    'cctv', 'chandelier', 'tubelight', 'exhaust', 'smart', 'solar',
    'shower', 'tank', 'washer', 'ro',
    'mirror', 'window', 'hanger', 'frame', 'mandir', 'kitchen', 'ceiling', 'woodCheck',
    # home banners
    'toolbox', 'winter', 'summer', 'monsoon',
]


# ---------------------------------------------------------------- colour
# Every picture gets one accent hue (its objects, shirts and backdrop tint), so a grid of services reads
# colourful while the technicians' navy overalls keep the brand. Trades keep a fixed hue; services rotate.
HUES = {
    'teal': dict(main='#14A3A3', dark='#0E7C7C', light='#93DEDC', bg='#E4F6F6', bg2='#C6ECEB', floor='#A2DAD8', wall='#F2FBFB'),
    'amber': dict(main='#E9A621', dark='#B87F0F', light='#F7D98F', bg='#FFF6E0', bg2='#FCEAB8', floor='#F2D79A', wall='#FFFBF0'),
    'orange': dict(main='#F08A3E', dark='#C9661E', light='#FBC79B', bg='#FFF1E6', bg2='#FDDDC4', floor='#F5CDAE', wall='#FFF8F2'),
    'blue': dict(main='#2F7FE0', dark='#1D5FB0', light='#A8CBF5', bg='#E8F1FD', bg2='#CFE2FA', floor='#B5D0F2', wall='#F4F8FE'),
    'green': dict(main='#2FA66A', dark='#1E7F4F', light='#9EDDBB', bg='#E8F7EE', bg2='#CDEEDB', floor='#A9DCBF', wall='#F3FBF6'),
    'purple': dict(main='#7C5CD6', dark='#5B3FB0', light='#C7B8F2', bg='#F1EDFD', bg2='#DFD6FA', floor='#C9BCF1', wall='#F8F6FE'),
    'rose': dict(main='#E5534B', dark='#B93A33', light='#F6B1AC', bg='#FDECEB', bg2='#F9D4D1', floor='#F0B9B5', wall='#FEF6F5'),
}
ROTATION = ['orange', 'teal', 'purple', 'green', 'rose', 'amber', 'blue']
TRADE_HUES = {'plumbing': 'teal', 'electrical': 'amber', 'carpentry': 'orange', 'waterproofing': 'blue', 'cleaning': 'green', 'furniture_assembly': 'purple'}


def hue_of(kind):
    return TRADE_HUES.get(kind) or ROTATION[KINDS.index(kind) % len(ROTATION)]


def recolour(body, swaps):
    # Two passes through placeholders, so a colour that is both a source and a target is not swapped twice.
    for i, (a, _) in enumerate(swaps):
        body = body.replace(a, f'@{i}@')
    for i, (_, b) in enumerate(swaps):
        body = body.replace(f'@{i}@', b)
    return body


def colour_swaps(kind):
    h = HUES[hue_of(kind)]
    return [('#2F5B9E', h['main']), ('#6E92CC', h['main']), ('#1D3B6F', h['dark']), ('#A9C2EE', h['light']), ('#8FB0E3', h['light']),
            ('#E7EEF9', h['bg']), ('#EAF0F9', h['bg']), ('#D3E0F3', h['bg2']), ('#C5D2E6', h['floor']), ('#F1F5FB', h['wall'])]


# Grey counterparts of every backdrop shade, for pictures on neutral cards.
NEUTRAL_SWAPS = [(h[k], g) for h in HUES.values() for k, g in (('bg', '#E8EBF0'), ('bg2', '#DADFE7'), ('floor', '#C9D0DB'), ('wall', '#F7F8FB'))]

DARK_KINDS = list(TRADE_HUES)


# ---------------------------------------------------------------- trade badges
# One bold object per trade, centred with room around it, for the navy circles on the home screen.
# Drawn on a 100 x 100 canvas with no backdrop: the circle behind it comes from the app.
def glow_disc(cx, cy, r, c, op):
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{c}" opacity="{op}"/>'


def badge(kind):
    W = '#FFFFFF'
    if kind == 'electrical':  # light bulb, glowing
        b = glow_disc(50, 42, 30, '#FFD54A', 0.16) + glow_disc(50, 42, 24, '#FFD54A', 0.18)
        b += path('M50 20 C38 20 30 29 30 40 C30 48 35 53 39 58 L39 63 L61 63 L61 58 C65 53 70 48 70 40 C70 29 62 20 50 20 Z', '#FFD54A')
        b += path('M44 26 C38 28 35 33 35 39', stroke=W, w=3.2, extra='opacity="0.7"')
        b += path('M44 58 L44 47 L50 52 L56 47 L56 58', stroke='#E59A12', w=2.6)
        b += rect(39, 63, 22, 5, '#DCE3EE', 2) + rect(40, 68, 20, 5, '#B9C3D3', 2) + rect(39, 73, 22, 5, '#DCE3EE', 2)
        b += path('M45 78 L55 78 L52 83 L48 83 Z', '#8792A2')
        return b
    if kind == 'plumbing':  # tap with a falling drop
        b = rect(14, 38, 10, 20, '#B9C3D3', 3) + rect(22, 41, 8, 14, '#DCE3EE', 2)
        b += path('M28 40 L62 40 Q74 40 74 52 L74 60 L62 60 L62 54 Q62 52 60 52 L28 52 Z', '#E9EEF5')
        b += path('M32 43 L60 43', stroke=W, w=2.4, extra='opacity="0.9"') + rect(62, 58, 12, 5, '#B9C3D3', 2)
        b += rect(46, 30, 6, 10, '#B9C3D3', 1) + rect(36, 24, 26, 8, '#14C2C2', 4) + circ(49, 28, 2.4, W)
        b += path('M68 68 Q74 76 74 80 A6 6 0 0 1 62 80 Q62 76 68 68 Z', '#5ED3F0') + path('M66 78 Q66 80 67.5 81.5', stroke=W, w=1.6)
        return b
    if kind == 'carpentry':  # hand saw
        teeth = ''.join(f'L{22 + i * 5 + 2.5} {64 + i * 0.6} L{22 + i * 5 + 5} {61 + i * 0.6} ' for i in range(9))
        g = 'transform="translate(-5 5) rotate(-20 50 50)"'
        b = f'<g {g}>' + path(f'M20 40 L68 33 L68 {61 + 9 * 0.6:.1f} {teeth}L20 61 Z', '#DCE3EE')
        b += path('M24 44 L64 38.5', stroke='#FFFFFF', w=2.6, extra='opacity="0.8"') + circ(30, 52, 1.6, '#B9C3D3') + circ(36, 51, 1.6, '#B9C3D3')
        b += path('M66 28 L84 28 Q90 28 90 34 L90 60 Q90 66 84 66 L66 66 Z', '#F08A3E') + rect(72, 38, 11, 18, '#1D3B6F', 5)
        b += path('M70 31 L84 31', stroke='#FBC79B', w=2.2) + '</g>'
        return b
    if kind == 'furniture_assembly':  # wardrobe
        b = rect(27, 18, 46, 60, '#8E6CE0', 6) + rect(27, 18, 46, 8, '#A88BEB', 6) + rect(31, 26, 18, 48, '#A88BEB', 3) + rect(51, 26, 18, 48, '#A88BEB', 3)
        b += rect(33, 28, 3, 40, W, 1.5, 'opacity="0.35"') + circ(46, 50, 2.4, '#FFD54A') + circ(54, 50, 2.4, '#FFD54A')
        b += rect(31, 78, 6, 6, '#5B3FB0', 2) + rect(63, 78, 6, 6, '#5B3FB0', 2)
        return b
    if kind == 'waterproofing':  # water drop
        b = path('M50 16 Q70 40 70 56 A20 20 0 0 1 30 56 Q30 40 50 16 Z', '#4FA3FF') + path('M41 50 Q38 58 42 64', stroke=W, w=3.4, extra='opacity="0.8"')
        return b
    if kind == 'cleaning':  # spray bottle
        b = rect(34, 42, 30, 40, '#3CC47E', 6) + rect(38, 52, 22, 16, W, 3, 'opacity="0.9"') + rect(42, 32, 14, 12, '#DCE3EE', 2)
        b += path('M42 32 L42 24 L66 24 L66 30 L56 30 L56 32 Z', '#E9EEF5') + path('M44 30 L36 40', stroke='#DCE3EE', w=3) + circ(74, 22, 2, W) + circ(76, 29, 1.6, W) + circ(73, 15, 1.4, W)
        return b
    raise KeyError(kind)


def badge_svg(kind):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">{badge(kind)}</svg>'


def svg(kind):
    body = recolour(scene_all(kind), colour_swaps(kind))
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 6 150 140">{body}</svg>'


if __name__ == '__main__':
    html_out, ts_out = sys.argv[1], sys.argv[2]
    cells = ''.join(f'<figure style="background:#1D3B6F;border-radius:50%">{badge_svg(k)}<figcaption style="color:#fff">{k}</figcaption></figure>' for k in DARK_KINDS)
    cells += ''.join(f'<figure>{svg(k)}<figcaption>{k}</figcaption></figure>' for k in KINDS)
    cells += ''.join(f'<figure style="background:#F2F4F8">{recolour(svg(k), NEUTRAL_SWAPS)}<figcaption>{k} grey</figcaption></figure>' for k in KINDS[5:19])
    with open(html_out, 'w', encoding='utf-8') as fh:
        fh.write('<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font:12px sans-serif;background:#F1F1F1;margin:8px}'
                 '.g{display:grid;grid-template-columns:repeat(7,104px);gap:5px}figure{margin:0;background:#fff;border-radius:12px;padding:3px}'
                 'figcaption{text-align:center;color:#555}</style></head>'
                 f'<body><div class="g">{cells}</div></body></html>')
    with open(ts_out, 'w', encoding='utf-8') as fh:
        fh.write('/* Generated by Fixzeo.Shared/ui/scripts/generate-service-scenes.py: original flat vector scenes, one per service. */\n')
        fh.write('export const SERVICE_SCENES = {\n')
        for k in KINDS:
            fh.write(f'  {k}: `{svg(k)}`,\n')
        fh.write('} as const;\n\nexport type ServiceArtKind = keyof typeof SERVICE_SCENES;\n')
        fh.write("\n/** One bold object per trade, for a navy circle (the home screen's quick-fix row). */\n")
        fh.write('export const SERVICE_SCENES_ON_NAVY: Partial<Record<ServiceArtKind, string>> = {\n')
        for k in DARK_KINDS:
            fh.write(f'  {k}: `{badge_svg(k)}`,\n')
        fh.write('};\n\n/** Backdrop shades and their grey counterparts, for pictures on neutral cards. */\n')
        fh.write('export const NEUTRAL_BACKDROP: ReadonlyArray<readonly [string, string]> = [\n')
        for a_, b_ in NEUTRAL_SWAPS:
            fh.write(f"  ['{a_}', '{b_}'],\n")
        fh.write('];\n')
    print('ok', len(KINDS))
