"""Tiny hand-drawn ink toolkit: wobbly 'boiling' strokes, faceless stick figures.

Everything is drawn at SS x supersampling and scaled down for soft ink edges.
Angles for limbs are in degrees: 0 = straight down, +90 = right, 180 = up.
"""
import math
import random
from PIL import Image, ImageDraw, ImageFont

SS = 3
INK = (29, 27, 31, 255)
PAPER = (250, 246, 236, 255)
CORAL = (228, 87, 62, 255)
SUN = (246, 196, 83, 255)
FONT_PATH = "C:/Windows/Fonts/Inkfree.ttf"


def lerp(a, b, t):
    return a + (b - a) * t


def ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def ease_out_back(t, s=1.6):
    t = max(0.0, min(1.0, t)) - 1
    return t * t * ((s + 1) * t + s) + 1


def vdir(a, length=1.0):
    r = math.radians(a)
    return (math.sin(r) * length, math.cos(r) * length)


def add(p, q):
    return (p[0] + q[0], p[1] + q[1])


def bezier(p0, p1, p2, n=24):
    out = []
    for i in range(n + 1):
        t = i / n
        out.append(((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
                    (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]))
    return out


class Pen:
    """Draws on an SS-scaled RGBA canvas. `boil` changes the wobble seed so lines shimmer."""

    def __init__(self, w, h, boil, bg=PAPER, jitter=1.0):
        self.img = Image.new("RGBA", (w * SS, h * SS), bg)
        self.d = ImageDraw.Draw(self.img)
        self.boil = boil
        self.k = 0
        self.jitter = jitter
        self.w, self.h = w, h

    def rng(self):
        self.k += 1
        return random.Random(self.k * 7919 + self.boil * 104729)

    # -- core stroke ---------------------------------------------------
    def stroke(self, pts, w=3.0, color=INK, jitter=None, taper=True, overshoot=1.5):
        jitter = self.jitter if jitter is None else jitter
        r = self.rng()
        pts = list(pts)
        if len(pts) < 2:
            return
        # sketchy overshoot at both ends
        if overshoot:
            (x0, y0), (x1, y1) = pts[0], pts[1]
            l = math.hypot(x1 - x0, y1 - y0) or 1
            o = r.uniform(0, overshoot)
            pts[0] = (x0 - (x1 - x0) / l * o, y0 - (y1 - y0) / l * o)
            (x0, y0), (x1, y1) = pts[-1], pts[-2]
            l = math.hypot(x1 - x0, y1 - y0) or 1
            o = r.uniform(0, overshoot)
            pts[-1] = (x0 - (x1 - x0) / l * o, y0 - (y1 - y0) / l * o)
        # resample
        seg = [math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) for i in range(len(pts) - 1)]
        total = sum(seg) or 1
        n = max(3, int(total / 3))
        res = []
        for i in range(n + 1):
            dist = total * i / n
            j = 0
            while j < len(seg) - 1 and dist > seg[j]:
                dist -= seg[j]
                j += 1
            t = dist / seg[j] if seg[j] else 0
            res.append((lerp(pts[j][0], pts[j + 1][0], t), lerp(pts[j][1], pts[j + 1][1], t), i / n))
        # low-frequency wobble
        knots = max(2, int(total / 35) + 2)
        kx = [r.gauss(0, jitter) for _ in range(knots)]
        ky = [r.gauss(0, jitter) for _ in range(knots)]
        kw = [r.uniform(0.8, 1.15) for _ in range(knots)]

        def sample(arr, t):
            f = t * (knots - 1)
            i = min(int(f), knots - 2)
            u = f - i
            u = (1 - math.cos(u * math.pi)) / 2
            return lerp(arr[i], arr[i + 1], u)

        out = []
        for x, y, t in res:
            ww = w * sample(kw, t)
            if taper:
                ww *= min(1.0, 0.45 + t * 5, 0.45 + (1 - t) * 5)
            out.append((x + sample(kx, t), y + sample(ky, t), ww))
        for i in range(len(out) - 1):
            x0, y0, w0 = out[i]
            x1, y1, _ = out[i + 1]
            self.d.line([(x0 * SS, y0 * SS), (x1 * SS, y1 * SS)], fill=color, width=max(1, int(w0 * SS)))
        for x, y, ww in out:
            rr = ww * SS / 2
            self.d.ellipse([x * SS - rr, y * SS - rr, x * SS + rr, y * SS + rr], fill=color)

    def poly_fill(self, pts, color):
        r = self.rng()
        j = self.jitter * 0.6
        self.d.polygon([((x + r.gauss(0, j)) * SS, (y + r.gauss(0, j)) * SS) for x, y in pts], fill=color)

    # -- shapes --------------------------------------------------------
    def circle(self, c, rad, w=3.0, color=INK, fill=None):
        r = self.rng()
        start = r.uniform(0, 360)
        sweep = 360 + r.uniform(8, 25)
        n = max(16, int(rad * 1.5))
        pts = []
        for i in range(n + 1):
            a = math.radians(start + sweep * i / n)
            rr = rad * (1 + 0.04 * math.sin(i * 0.7 + r.uniform(0, 1)))
            pts.append((c[0] + math.cos(a) * rr, c[1] + math.sin(a) * rr * 0.97))
        if fill:
            self.poly_fill(pts[:n], fill)
        self.stroke(pts, w, color, taper=True, overshoot=0)

    def rect(self, x0, y0, x1, y1, w=3.0, color=INK, fill=None):
        if fill:
            self.poly_fill([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], fill)
        # four separate strokes, like a quick hand
        self.stroke([(x0, y0), (x1, y0)], w, color)
        self.stroke([(x1, y0), (x1, y1)], w, color)
        self.stroke([(x1, y1), (x0, y1)], w, color)
        self.stroke([(x0, y1), (x0, y0)], w, color)

    def dashed_path(self, pts, frac=1.0, dash=7, gap=5, w=2.5, color=CORAL):
        seg = []
        for i in range(len(pts) - 1):
            seg.append((pts[i], pts[i + 1], math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])))
        total = sum(s[2] for s in seg) * frac

        def at(dist):
            for a, b, l in seg:
                if dist <= l:
                    t = dist / l if l else 0
                    return (lerp(a[0], b[0], t), lerp(a[1], b[1], t))
                dist -= l
            return seg[-1][1]

        d = 0.0
        while d < total:
            e = min(d + dash, total)
            self.stroke([at(d), at((d + e) / 2), at(e)], w, color, taper=False, overshoot=0, jitter=0.4)
            d += dash + gap

    def text(self, xy, s, size=26, color=INK, angle=0.0, anchor="mm", alpha=1.0):
        font = ImageFont.truetype(FONT_PATH, int(size * SS))
        tmp = Image.new("RGBA", (int(size * SS * (len(s) + 2)), int(size * SS * 2.4)), (0, 0, 0, 0))
        td = ImageDraw.Draw(tmp)
        c = (color[0], color[1], color[2], int(255 * alpha))
        td.text((tmp.width / 2, tmp.height / 2), s, font=font, fill=c, anchor="mm",
                stroke_width=max(1, int(size * SS * 0.035)), stroke_fill=c)
        tmp = tmp.rotate(angle, resample=Image.BICUBIC, expand=True)
        r = self.rng()
        x, y = xy[0] + r.gauss(0, 0.4), xy[1] + r.gauss(0, 0.4)
        self.img.alpha_composite(tmp, (int(x * SS - tmp.width / 2), int(y * SS - tmp.height / 2)))

    def finish(self):
        return self.img.resize((self.w, self.h), Image.LANCZOS)


# -- faceless stick figure ------------------------------------------------
class Body:
    def __init__(self, scale=1.0):
        s = scale
        self.torso = 50 * s
        self.head = 15 * s
        self.upper = 26 * s
        self.fore = 26 * s
        self.thigh = 32 * s
        self.shin = 32 * s
        self.w = 3.4 * s
        self.foot = 8 * s


BASE_POSE = dict(x=0.0, ground=0.0, air=0.0, lean=0.0, tilt=0.0, arch=0.0,
                 a_sh=-12.0, a_el=-5.0, b_sh=12.0, b_el=5.0,
                 a_hip=-8.0, a_kn=-3.0, b_hip=8.0, b_kn=3.0, face=-1.0)


def pose(**kw):
    p = dict(BASE_POSE)
    p.update(kw)
    return p


def blend(p, q, t):
    return {k: lerp(p[k], q[k], t) for k in p}


def keyed(keys, f):
    """keys: list of (frame, pose). Eased interpolation between neighbours."""
    if f <= keys[0][0]:
        return dict(keys[0][1])
    for (f0, p0), (f1, p1) in zip(keys, keys[1:]):
        if f0 <= f <= f1:
            return blend(p0, p1, ease((f - f0) / (f1 - f0)) if f1 > f0 else 1)
    return dict(keys[-1][1])


def figure_joints(P, B):
    # legs from hip (0,0); find lowest foot to plant on ground
    def leg(h, k):
        knee = vdir(h, B.thigh)
        foot = add(knee, vdir(k, B.shin))
        return knee, foot

    ak, af = leg(P["a_hip"], P["a_kn"])
    bk, bf = leg(P["b_hip"], P["b_kn"])
    low = max(af[1], bf[1])
    hip = (P["x"], P["ground"] - low - P["air"])
    J = {"hip": hip}
    J["a_knee"], J["a_foot"] = add(hip, ak), add(hip, af)
    J["b_knee"], J["b_foot"] = add(hip, bk), add(hip, bf)
    up = vdir(180 + P["lean"], B.torso)
    neck = add(hip, up)
    J["neck"] = neck
    J["shoulder"] = add(hip, vdir(180 + P["lean"], B.torso * 0.9))
    J["head"] = add(neck, vdir(180 + P["lean"] + P["tilt"], B.head + 3 * B.torso / 50))
    for s in ("a", "b"):
        el = add(J["shoulder"], vdir(P[s + "_sh"], B.upper))
        J[s + "_elbow"] = el
        J[s + "_hand"] = add(el, vdir(P[s + "_el"], B.fore))
    return J


def draw_figure(pen, P, B, head_fill=PAPER, hands=True):
    J = figure_joints(P, B)
    face = 1 if P["face"] >= 0 else -1
    w = B.w
    # torso with slight arch
    mid = ((J["hip"][0] + J["neck"][0]) / 2 + P["arch"], (J["hip"][1] + J["neck"][1]) / 2)
    for s in ("b", "a"):
        pen.stroke([J["hip"], J[s + "_knee"], J[s + "_foot"]], w)
        f = J[s + "_foot"]
        pen.stroke([f, (f[0] + face * B.foot, f[1] + 0.5)], w * 0.9, taper=False)
    pen.stroke(bezier(J["hip"], mid, J["neck"], 10), w)
    for s in ("b", "a"):
        pen.stroke([J["shoulder"], J[s + "_elbow"], J[s + "_hand"]], w)
        if hands:
            pen.circle(J[s + "_hand"], 1.9 * B.w / 3.4, w * 0.7, fill=INK)
    pen.circle(J["head"], B.head, w, fill=head_fill)
    return J


def ramp_palette(pairs, extra=(), size=256):
    """Palette image built from colour ramps (a -> b, steps) so small accents keep their hue."""
    cols = []
    for a, b, steps in pairs:
        for i in range(steps):
            t = i / (steps - 1)
            c = tuple(int(round(lerp(a[j], b[j], t))) for j in range(3))
            if c not in cols:
                cols.append(c)
    for c in extra:
        if tuple(c[:3]) not in cols:
            cols.append(tuple(c[:3]))
    cols = cols[:size]
    pal = Image.new("P", (1, 1))
    flat = [v for c in cols for v in c]
    pal.putpalette(flat + flat[-3:] * (256 - len(cols)))
    return pal, len(cols)
