"""Shared doodles: picture cards and their little drawings, scissors."""
import math
from inkkit import INK, PAPER, CORAL, SUN, vdir, add


def card(pen, cx, cy, w, h, ang=0.0, kind="mountain", lw=2.6, fill=PAPER, outline=INK):
    ca, sa = math.cos(math.radians(ang)), math.sin(math.radians(ang))

    def T(u, v):  # normalized (-.5..+.5) -> canvas
        x, y = u * w, v * h
        return (cx + x * ca - y * sa, cy + x * sa + y * ca)

    corners = [T(-.5, -.5), T(.5, -.5), T(.5, .5), T(-.5, .5)]
    pen.poly_fill(corners, fill)
    for i in range(4):
        pen.stroke([corners[i], corners[(i + 1) % 4]], lw, outline)
    m = min(w, h)
    t = lw * 0.8
    if kind == "mountain":
        pen.circle(T(-.22, -.2), m * 0.1, t, fill=SUN)
        pen.stroke([T(-.42, .3), T(-.16, -.08), T(-.02, .12), T(.16, -.24), T(.42, .3)], t)
        pen.stroke([T(.06, -.06), T(.16, -.24), T(.25, -.08)], t * 0.7)
        pen.stroke([T(-.42, .3), T(.42, .3)], t)
    elif kind == "plant":
        pen.stroke([T(-.14, .1), T(-.1, .38), T(.1, .38), T(.14, .1), T(-.14, .1)], t)
        for a, b in [((-.02, .1), (-.3, -.25)), ((0, .1), (.05, -.38)), ((.02, .1), (.3, -.18))]:
            pen.stroke([T(*a), T((a[0] + b[0]) / 2 - .06, (a[1] + b[1]) / 2), T(*b)], t)
    elif kind == "chair":
        pen.stroke([T(-.3, .05), T(-.3, -.25), T(.3, -.25), T(.3, .05)], t)
        pen.stroke([T(-.36, .05), T(.36, .05), T(.36, .22), T(-.36, .22), T(-.36, .05)], t)
        pen.stroke([T(-.3, .22), T(-.32, .36)], t)
        pen.stroke([T(.3, .22), T(.32, .36)], t)
    elif kind == "lines":
        for i, v in enumerate((-.28, -.1, .08, .26)):
            pen.stroke([T(-.36, v), T(-.1, v + .02), T(.18 - .12 * (i % 2), v - .01)], t * 0.8)
    elif kind == "cup":
        pen.stroke([T(-.2, -.15), T(-.16, .3), T(.16, .3), T(.2, -.15), T(-.2, -.15)], t)
        pen.stroke([T(.2, -.05), T(.34, -.02), T(.33, .14), T(.18, .16)], t)
        pen.stroke([T(-.05, -.25), T(-.02, -.35), T(-.06, -.44)], t * 0.6)
        pen.stroke([T(.07, -.25), T(.1, -.35), T(.06, -.44)], t * 0.6)
    elif kind == "heart":
        pts = []
        for i in range(33):
            a = math.pi * 2 * i / 32
            x = 16 * math.sin(a) ** 3
            y = -(13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a))
            pts.append(T(x / 70, y / 60))
        pen.poly_fill(pts, CORAL)
        pen.stroke(pts, t)
    elif kind == "lamp":
        pen.stroke([T(-.2, -.05), T(-.1, -.35), T(.1, -.35), T(.2, -.05), T(-.2, -.05)], t)
        pen.stroke([T(0, -.05), T(0, .3)], t)
        pen.stroke([T(-.16, .32), T(.16, .32)], t)
    return T


def scissors(pen, hand, ang, open_deg, scale=1.0, lw=2.6):
    pivot = add(hand, vdir(ang, 12 * scale))
    for s in (1, -1):
        tip = add(pivot, vdir(ang + s * open_deg / 2, 30 * scale))
        side = add(pivot, vdir(ang + s * open_deg / 2 + s * 12, 10 * scale))
        pen.poly_fill([pivot, side, tip], (210, 210, 214, 255))
        pen.stroke([pivot, side, tip, pivot], lw * 0.8, overshoot=0)
        loop_c = add(pivot, vdir(ang + 180 - s * (28 + open_deg / 3), 10 * scale))
        pen.circle(loop_c, 4.6 * scale, lw * 0.9, fill=CORAL)
    pen.circle(pivot, 1.6 * scale, lw * 0.6, fill=INK)
    return add(pivot, vdir(ang, 30 * scale))


def check(pen, x, y, s=1.0, color=INK, w=3.0):
    pen.stroke([(x - 7 * s, y), (x - 2 * s, y + 6 * s), (x + 9 * s, y - 8 * s)], w, color)


def lock(pen, x, y, s=1.0, w=2.6):
    pen.stroke([(x - 5 * s, y - 2 * s), (x - 5 * s, y - 9 * s), (x, y - 13 * s), (x + 5 * s, y - 9 * s), (x + 5 * s, y - 2 * s)], w)
    pen.rect(x - 8 * s, y - 2 * s, x + 8 * s, y + 10 * s, w, fill=(246, 196, 83, 255))
    pen.circle((x, y + 4 * s), 1.4 * s, w * 0.6, fill=INK)
