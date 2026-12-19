"""Animated transparent icon: a faceless figure leans on a stack of picture cards,
flips the front one into the air, catches it and files it back.  Everything rests on
the bottom edge so the icon can sit on a separately drawn table.
Run: python scripts/art/icon.py [outdir]"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image
from inkkit import (Pen, Body, pose, keyed, draw_figure, figure_joints, bezier, ease, lerp, vdir, add,
                    INK, CORAL, SUN, PAPER, ramp_palette)
from doodles import card

SIZE = 256
N = 40
MS = 75
BASE = 251                  # the "table top": lowest ink sits here
CW, CH = 60, 76             # card size
B = Body(0.85)
B.w = 4.4
B.foot = 8


def card_center_on_base(cx, ang):
    a = math.radians(abs(ang))
    return (cx, BASE - (CH / 2 * math.cos(a) + CW / 2 * math.sin(a)) + 1)


BACK = [(214, 7, "plant"), (188, -6, "heart")]
FRONT_REST = card_center_on_base(198, -2) + (-2,)

S = dict(x=128, ground=BASE)
P_REST = pose(**S, face=1, lean=6, tilt=6, a_sh=-51, a_el=37, b_sh=50, b_el=72,
              a_hip=12, a_kn=10, b_hip=-6, b_kn=-3)
P_GRAB = pose(**S, face=1, lean=15, tilt=12, a_sh=-40, a_el=20, b_sh=62, b_el=88,
              a_hip=26, a_kn=-6, b_hip=-12, b_kn=-26)
P_FLICK = pose(**S, face=1, air=5, lean=-4, tilt=-22, a_sh=-60, a_el=-20, b_sh=172, b_el=178,
               a_hip=4, a_kn=2, b_hip=-4, b_kn=-2)
P_WATCH = pose(**S, face=1, lean=-6, tilt=-26, a_sh=-51, a_el=37, b_sh=51, b_el=-37,
               a_hip=-12, a_kn=-5, b_hip=12, b_kn=5)
P_CATCH = pose(**S, face=1, lean=-2, tilt=-18, a_sh=-51, a_el=37, b_sh=165, b_el=172,
               a_hip=-10, a_kn=-4, b_hip=10, b_kn=4)
P_PLACE = pose(**S, face=1, lean=16, tilt=12, a_sh=-40, a_el=20, b_sh=64, b_el=88,
               a_hip=24, a_kn=-6, b_hip=-12, b_kn=-24)

KEYS = [(0, P_REST), (6, P_REST), (9, P_GRAB), (12, P_FLICK), (15, P_WATCH), (25, P_WATCH),
        (28, P_CATCH), (32, P_PLACE), (35, P_PLACE), (39, P_REST)]

LAUNCH, LAND = 12, 27


def fig_pose(f):
    P = keyed(KEYS, f)
    if 15 <= f < 25:  # foot tap while watching
        P["b_kn"] += 10 * max(0, math.sin((f - 15) * 1.2))
    if 32 <= f < 36:  # pat pat
        P["b_el"] += 7 * math.sin((f - 32) * math.pi)
    return P


def hand(f):
    return figure_joints(fig_pose(f), B)["b_hand"]


def card_state(f):
    rx, ry, ra = FRONT_REST
    grip_below = (6, 36)
    grip_above = (0, -26)
    if f < 8 or f >= 34:
        return rx, ry, ra
    if f < 12:  # lifted from the stack
        hx, hy = hand(f)
        t = ease((f - 8) / 4)
        return (lerp(rx, hx + grip_above[0], t), lerp(ry, hy + grip_above[1], t), lerp(ra, -10, t))
    if f < LAND:  # flight, one full spin
        t = (f - LAUNCH) / (LAND - LAUNCH)
        p0 = add(hand(LAUNCH), grip_above)
        p2 = add(hand(LAND), grip_above)
        apex = ((p0[0] + p2[0]) / 2 - 10, (4 * 58 - p0[1] - p2[1]) / 2)
        x, y = bezier(p0, apex, p2, 60)[int(t * 60)]
        return x, y, -10 - 360 * ease(t)
    if f < 32:  # from overhead back down to the stack
        hx, hy = hand(f)
        t = ease((f - LAND) / 5)
        g = (lerp(grip_above[0], grip_below[0], t), lerp(grip_above[1], grip_below[1], t))
        return hx + g[0], hy + g[1], lerp(-10, ra, t)
    t = ease((f - 32) / 2)
    hx, hy = hand(f)
    return lerp(hx + grip_below[0], rx, t), lerp(hy + grip_below[1], ry, t), ra


def frame(f):
    pen = Pen(SIZE, SIZE, boil=f // 2, bg=(0, 0, 0, 0), jitter=.8)
    for cx, a, kind in BACK:
        x, y = card_center_on_base(cx, a)
        card(pen, x, y, CW, CH, a, kind, lw=4)
    cx, cy, ca = card_state(f)
    in_air = LAUNCH <= f < LAND
    if not in_air and f < 12 or f >= 28:
        card(pen, cx, cy, CW, CH, ca, "mountain", lw=4)
    P = fig_pose(f)
    J = draw_figure(pen, P, B)
    if in_air or 9 <= f < 12 or 27 <= f < 28:
        card(pen, cx, cy, CW, CH, ca, "mountain", lw=4)
    if in_air:  # whirl lines around the spinning card
        for k in (0, 1):
            a0 = ca * 1.0 + k * 180
            pts = [(cx + math.cos(math.radians(a)) * 52, cy + math.sin(math.radians(a)) * 52)
                   for a in range(int(a0), int(a0) + 70, 10)]
            pen.stroke(pts, 3, INK)
    if 11 <= f < 14:  # flick lines from the hand
        hx, hy = J["b_hand"]
        for dx in (-12, 0, 12):
            pen.stroke([(hx + dx, hy - 4), (hx + dx * 1.3, hy - 22)], 3, INK)
    if 27 <= f < 31:  # catch sparkle
        hx, hy = J["b_hand"]
        for a in range(0, 360, 60):
            pen.stroke([add((hx, hy - 26), vdir(a, 44)), add((hx, hy - 26), vdir(a, 53))], 3.4, CORAL)
    if 32 <= f < 37:  # pat pat
        rx, ry, _ = FRONT_REST
        for s in (-1, 1):
            pen.stroke([(rx + s * 20, ry - 48), (rx + s * 28, ry - 58)], 3.2, CORAL)
    if 15 <= f < 25 and (f // 2) % 2 == 0:  # tap tap
        fx, fy = J["b_foot"]
        pen.stroke([(fx + 10, fy - 10), (fx + 16, fy - 16)], 2.6, INK)
    return pen.finish()


def flat_rgb(im, threshold=110):
    rgb = Image.new("RGB", im.size, INK[:3])
    rgb.paste(im.convert("RGB"), mask=im.getchannel("A").point(lambda a: 255 if a >= threshold else 0))
    return rgb


def shared_palette(frames):
    pal, _ = ramp_palette([(INK, PAPER, 10), (INK, CORAL, 5), (CORAL, PAPER, 4), (INK, SUN, 4), (SUN, PAPER, 4)],
                          extra=[(232, 226, 212)], size=31)
    return pal


def to_gif_frame(im, shared, threshold=110):
    alpha = im.getchannel("A")
    p = flat_rgb(im, threshold).quantize(palette=shared, dither=Image.Dither.NONE)
    pal = p.getpalette()[:31 * 3]
    pal += [0, 0, 0] * (31 - len(pal) // 3) + [255, 0, 255]
    p.putpalette(pal)
    p.paste(31, mask=alpha.point(lambda a: 255 if a < threshold else 0))
    p.info["transparency"] = 31
    return p


def main(outdir):
    os.makedirs(outdir, exist_ok=True)
    frames = [frame(f) for f in range(N)]
    d = [MS] * N
    frames[0].save(os.path.join(outdir, "icon.webp"), save_all=True, append_images=frames[1:], duration=d,
                   loop=0, quality=92, method=4, lossless=False)
    shared = shared_palette(frames)
    g = [to_gif_frame(fr, shared) for fr in frames]
    g[0].save(os.path.join(outdir, "icon.gif"), save_all=True, append_images=g[1:], duration=d, loop=0,
              disposal=2, transparency=31, optimize=False)


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "docs/art"
    if len(sys.argv) > 2:  # review sheet on a table-ish colour
        cols = 8
        fr = [frame(f) for f in range(0, N, 2)]
        sheet = Image.new("RGBA", (SIZE * cols // 2, SIZE * ((len(fr) + cols - 1) // cols) // 2), (176, 132, 92, 255))
        for i, im in enumerate(fr):
            ox, oy = (i % cols) * SIZE // 2, (i // cols) * SIZE // 2
            sheet.alpha_composite(im.resize((SIZE // 2, SIZE // 2), Image.LANCZOS), (ox, oy))
            from PIL import ImageDraw
            ImageDraw.Draw(sheet).rectangle([ox, oy, ox + SIZE // 2 - 1, oy + SIZE // 2 - 1], outline=(120, 90, 60, 255))
        sheet.save(sys.argv[2])
    else:
        main(out)
