"""README banner: a faceless stick figure snips a picture out of a web page and
flings it onto their own local board.  Run: python scripts/art/banner.py [outdir]"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from inkkit import (Pen, Body, pose, keyed, draw_figure, figure_joints, bezier, ease, ease_out_back,
                    lerp, vdir, add, INK, PAPER, CORAL, SUN, ramp_palette)
from doodles import card, scissors, check, lock

W, H = 960, 320
N = 96
MS = 80
GROUND = 296
FX = 452

TARGET = (290, 123, 120, 94)       # cx, cy, w, h of the picture that gets captured
SLOT = (869, 150, 82, 64)          # where it lands on the board
CUT = [(354, 72), (354, 174), (226, 174), (226, 72), (354, 72)]

B = Body()
S = dict(x=FX, ground=GROUND)
P_IDLE = pose(**S)
P_HMM = pose(**S, lean=-4, tilt=-16, a_sh=-30, a_el=170, b_sh=20, b_el=-80)
P_BANG = pose(**S, air=8, lean=5, tilt=12, a_sh=-145, a_el=-165, b_sh=145, b_el=165,
              a_hip=-4, a_kn=-2, b_hip=4, b_kn=2)
P_REACH = pose(**dict(S, x=FX - 6), lean=-10, tilt=-6, a_sh=-112, a_el=-118, b_sh=55, b_el=95,
               a_hip=-32, a_kn=-12, b_hip=22, b_kn=14)
P_CATCH = pose(**S, lean=-6, tilt=-14, a_sh=-150, a_el=-168, b_sh=30, b_el=20)
P_WIND = pose(**S, face=1, lean=-16, tilt=-10, a_sh=-160, a_el=-110, b_sh=100, b_el=95,
              a_hip=-14, a_kn=-6, b_hip=28, b_kn=12)
P_THROW = pose(**dict(S, x=FX + 8), face=1, lean=16, tilt=8, a_sh=-265, a_el=-250, b_sh=-40, b_el=-20,
               a_hip=-35, a_kn=-95, b_hip=18, b_kn=4)
P_FOLLOW = pose(**dict(S, x=FX + 8), face=1, lean=8, tilt=6, a_sh=-280, a_el=-300, b_sh=-30, b_el=-10,
                a_hip=-20, a_kn=-40, b_hip=14, b_kn=4)
P_PROUD = pose(**dict(S, x=FX + 8), face=1, lean=-3, tilt=8, a_sh=-411, a_el=-323, b_sh=51, b_el=-37,
               a_hip=-14, a_kn=-6, b_hip=14, b_kn=6)
P_NOD = dict(P_PROUD, tilt=16, lean=-1)

KEYS = [(0, P_IDLE), (3, P_HMM), (10, P_HMM), (13, P_BANG), (16, P_BANG), (21, P_REACH), (35, P_REACH),
        (38, P_IDLE), (45, P_CATCH), (48, P_CATCH), (53, P_WIND), (55, P_WIND), (57, P_THROW),
        (62, P_FOLLOW), (69, P_PROUD), (73, P_NOD), (77, P_PROUD), (95, P_PROUD)]


def figure_pose(f):
    P = keyed(KEYS, f)
    if 21 <= f <= 35:  # snipping: small jabs with the arm and a bob
        P["a_sh"] += 5 * math.sin(f * 1.9)
        P["air"] += 1.5 * abs(math.sin(f * 1.0))
    if f < 3:
        P["face"] = -1
    P["face"] = -1 if f < 50 else 1
    return P


def hand_at(f):
    return figure_joints(figure_pose(f), B)["a_hand"]


def card_state(f):
    """-> (cx, cy, w, h, ang) or None"""
    tx, ty, tw, th = TARGET
    sx, sy, sw, sh = SLOT
    if f < 36:
        return None
    if f < 42:
        k = ease_out_back((f - 36) / 5)
        return (tx, ty - 8 * k, tw * (1 + .1 * k), th * (1 + .1 * k), -6 * k)
    if f < 48:
        t = ease((f - 42) / 6)
        hx, hy = hand_at(48)
        p = bezier((tx, ty - 8), (380, 20), (hx, hy - 30), 40)[int(t * 40)]
        s = lerp(1.1, .72, t)
        return (p[0], p[1], tw * s, th * s, lerp(-6, 10, t))
    if f < 56:
        hx, hy = hand_at(f)
        t = (f - 48) / 8
        return (hx, hy - 30, tw * .72, th * .72, lerp(10, -24, ease(t)))
    if f < 64:
        t = (f - 56) / 8
        t = t * t * (3 - 2 * t) * .4 + t * .6
        hx, hy = hand_at(56)
        p = bezier((hx, hy - 30), (690, -40), (sx, sy), 60)[int(t * 60)]
        return (p[0], p[1], lerp(tw * .72, sw, t), lerp(th * .72, sh, t), lerp(-24, 362, t))
    return (sx, sy, sw, sh, 2)


def flight_path(f):
    if 56 <= f < 64:
        hx, hy = hand_at(56)
        return bezier((hx, hy - 30), (690, -40), (SLOT[0], SLOT[1]), 60), (f - 56) / 8
    if 42 <= f < 48:
        hx, hy = hand_at(48)
        return bezier((TARGET[0], TARGET[1] - 8), (380, 20), (hx, hy - 30), 40), (f - 42) / 6
    return None, 0


def draw_browser(pen):
    pen.rect(40, 34, 372, 278, 3.2, fill=(255, 253, 248, 255))
    pen.stroke([(40, 58), (372, 58)], 2.6)
    for i in range(3):
        pen.circle((54 + i * 13, 46), 3.6, 2, fill=[CORAL, SUN, PAPER][i])
    pen.stroke([(100, 46), (250, 46)], 9, (232, 226, 212, 255), taper=False, jitter=.4)
    card(pen, 136, 113, 150, 72, 0, "lamp", lw=2.2)
    for v in (166, 180, 194):
        pen.stroke([(62, v), (140, v + 1), (196 - (v % 3) * 8, v)], 1.8, (90, 86, 92, 255))
    card(pen, 110, 238, 100, 60, 0, "cup", lw=2.2)
    for v in (212, 226, 240, 254):
        pen.stroke([(178, v), (260, v + 1), (346 - (v % 4) * 10, v)], 1.8, (90, 86, 92, 255))
    card(pen, *TARGET, 0, "mountain", lw=2.2)


BOARD_CARDS = [((663, 138, 94, 60), "plant", -2), ((663, 222, 94, 92), "lines", 1.5),
               ((769, 130, 94, 44), "heart", 1), ((769, 212, 94, 108), "chair", -1.5),
               ((869, 230, 82, 76), "cup", 2)]


def draw_board(pen, f, dx):
    pen.rect(604 + dx, 30, 924 + dx, 280, 3.4, fill=(255, 251, 240, 255))
    pen.text((764 + dx, 64), "Mochi", 40, INK, angle=1.5)
    pen.stroke(bezier((660 + dx, 90), (760 + dx, 82), (866 + dx, 88), 16), 3, CORAL)
    lock(pen, 900 + dx, 58, .9)
    for (cx, cy, w, h), kind, a in BOARD_CARDS:
        card(pen, cx + dx, cy, w, h, a, kind, lw=2.2)
    if f < 64:  # empty slot waiting for the capture
        sx, sy, sw, sh = SLOT
        pen.dashed_path([(sx - sw / 2 + dx, sy - sh / 2), (sx + sw / 2 + dx, sy - sh / 2), (sx + sw / 2 + dx, sy + sh / 2),
                         (sx - sw / 2 + dx, sy + sh / 2), (sx - sw / 2 + dx, sy - sh / 2)], 1, 5, 5, 1.8, (160, 152, 140, 255))


def frame(f):
    pen = Pen(W, H, boil=f // 6, jitter=.9)  # scenery boils slowly (keeps the GIF small)
    # ground under the figure
    pen.stroke([(396, GROUND + 1), (512, GROUND + 2)], 2.6)
    pen.stroke([(522, GROUND + 1), (540, GROUND + 1)], 2.2)

    draw_browser(pen)
    # cut line drawn by the snipping
    if 20 <= f < 46:
        frac = min(1, (f - 20) / 15)
        pen.dashed_path(CUT, frac, 7, 5, 2.6, CORAL)

    dx = 0
    if 64 <= f <= 67:
        dx = [3, -3, 2, -1][f - 64]
    draw_board(pen, f, dx)
    pen.boil, pen.k = 1000 + f // 2, 0      # characters and effects boil faster

    P = figure_pose(f)
    J = draw_figure(pen, P, B)
    head = J["head"]

    # -- props ------------------------------------------------------------
    if 16 <= f < 37:
        k = min(1, (f - 16) / 3)
        opn = 26 if (f // 2) % 2 == 0 else 4
        if f < 21:
            opn = 10
        scissors(pen, J["a_hand"], P["a_el"], opn, scale=.5 + .5 * ease_out_back(k))
        if 16 <= f < 19:  # ta-da sparkle
            for a in range(0, 360, 60):
                c = J["a_hand"]
                pen.stroke([add(c, vdir(a, 14)), add(c, vdir(a, 21))], 2, CORAL)
    if 37 <= f < 46:  # scissors flicked over the shoulder
        t = (f - 37) / 9
        p = bezier(J["shoulder"], (500, -20), (600, -60), 20)[int(t * 20)]
        scissors(pen, p, t * 900, 14)
        if f < 41:
            for i in range(3):
                pen.stroke(bezier(add(p, (-14 - i * 6, 8 + i * 6)), add(p, (-30 - i * 8, 22 + i * 4)), add(p, (-42 - i * 9, 38)), 6), 1.6)

    # -- the capture card ---------------------------------------------------
    path, t = flight_path(f)
    if path:
        n = len(path) - 1
        for off in (-7, 0, 7):
            a, b = max(0, t - .32), max(0, t - .08)
            pts = path[int(a * n):int(b * n) + 1]
            if len(pts) > 2:
                pts = [(x, y + off) for x, y in pts]
                pen.stroke(pts, 1.6, (120, 114, 108, 255))
    cs = card_state(f)
    if cs:
        card(pen, *cs, "mountain", lw=2.4)
    if 36 <= f < 42:  # pop!
        c = (TARGET[0], TARGET[1] - 8)
        for a in range(20, 360, 45):
            r0 = 66 + (f - 36) * 3
            pen.stroke([add(c, (math.cos(math.radians(a)) * r0, math.sin(math.radians(a)) * r0 * .8)),
                        add(c, (math.cos(math.radians(a)) * (r0 + 10), math.sin(math.radians(a)) * (r0 + 10) * .8))], 2.2)
    if 64 <= f < 71:  # thwap
        sx, sy = SLOT[0], SLOT[1]
        k = (f - 64)
        for a in (200, 240, 290, 330, 20):
            pen.stroke([add((sx, sy), vdir(a + 90, 46 + k * 3)), add((sx, sy), vdir(a + 90, 58 + k * 4))], 2.4, CORAL)

    # -- arm swoosh on the throw -------------------------------------------
    if 55 <= f < 60:
        sh = J["shoulder"]
        for i, r in enumerate((60, 70)):
            pts = [add(sh, vdir(a, r)) for a in range(-150, -268, -8)]
            pen.stroke(pts, 2 - i * .4, (120, 114, 108, 255))
    # dust when lunging / landing
    for f0, foot in ((21, "a_foot"), (16, "a_foot"), (57, "b_foot")):
        if f0 <= f < f0 + 4:
            k = f - f0
            fx, fy = J[foot]
            for s in (-1, 1):
                pen.circle((fx + s * (8 + k * 4), fy - 3 - k), 2.5 + k, 1.6)

    # -- annotations ------------------------------------------------------------
    if 2 <= f < 12:
        pen.text((head[0] - 34, head[1] - 32 + math.sin(f) * 1.5), "hmm...", 22, INK, angle=8)
    if 12 <= f < 19:
        pen.text((head[0] + 4, head[1] - 46), "!", 46, CORAL, angle=-6)
        pen.stroke([(head[0] - 20, head[1] - 30), (head[0] - 27, head[1] - 38)], 2.2)
        pen.stroke([(head[0] + 22, head[1] - 30), (head[0] + 29, head[1] - 38)], 2.2)
    if 21 <= f < 28:
        pen.text((395, 84), "snip!", 24, CORAL, angle=12)
    if 28 <= f < 36:
        pen.text((402, 196), "snip!", 24, CORAL, angle=-10)
    if 56 <= f < 63:
        pen.text((590, 14), "fwip!", 22, INK, angle=-4)
    if 64 <= f < 74:
        pen.text((938, 108), "thwap!", 20, CORAL, angle=-70)
    if f >= 68:
        a = min(1, (f - 68) / 3)
        pen.text((744, 302), "saved to your own browser", 19, INK, angle=0, alpha=a)
        if f >= 70:
            check(pen, 878, 300, .9, CORAL, 3)
    if 73 <= f < 80:
        pen.text((head[0] + 30, head[1] - 30), "~", 26, INK, angle=-20)
    return pen.finish()


def main(outdir):
    os.makedirs(outdir, exist_ok=True)
    frames = [frame(f) for f in range(N)]
    durations = [MS] * N
    durations[-1] = 900
    rgb = [fr.convert("RGB") for fr in frames]
    rgb[0].save(os.path.join(outdir, "banner.webp"), save_all=True, append_images=rgb[1:], duration=durations,
                loop=0, quality=80, method=4)
    shared, _ = ramp_palette([(PAPER, INK, 18), (PAPER, CORAL, 7), (CORAL, INK, 4), (PAPER, SUN, 6),
                              (SUN, INK, 4), ((255, 253, 248), INK, 8), ((255, 251, 240), INK, 8)],
                             extra=[(232, 226, 212), (210, 210, 214), (160, 152, 140), (120, 114, 108), (90, 86, 92)])
    pal = [fr.quantize(palette=shared, dither=Image.Dither.NONE) for fr in rgb]
    pal[0].save(os.path.join(outdir, "banner.gif"), save_all=True, append_images=pal[1:], duration=durations,
                loop=0, optimize=True, disposal=1)
    return frames


if __name__ == "__main__":
    from PIL import Image
    out = sys.argv[1] if len(sys.argv) > 1 else "docs/art"
    if len(sys.argv) > 2:  # contact sheet for review
        fr = [frame(f) for f in range(0, N, 4)]
        cols = 4
        sheet = Image.new("RGB", (W * cols // 2, H * ((len(fr) + cols - 1) // cols) // 2), "white")
        for i, im in enumerate(fr):
            sheet.paste(im.resize((W // 2, H // 2)), ((i % cols) * W // 2, (i // cols) * H // 2))
        sheet.save(sys.argv[2])
    else:
        main(out)
else:
    from PIL import Image
