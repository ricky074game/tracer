"""
Makes the example images in this folder. Everything is drawn from scratch,
so the images are original and free to use (same MIT license as the repo).

    pip install numpy opencv-python cairocffi
    python examples/generate.py

art/    flat "scans" of drawings in different media and papers
floor/  the same drawings photographed on a floor, with different floors,
        angles and lighting (lamp, daylight, shadows, glare, dim room)
"""

import math
import os
import random

import cairocffi as cairo
import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 1280, 960


def save(path, img):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    out = np.clip(img * 255, 0, 255).astype(np.uint8)
    cv2.imwrite(path, cv2.cvtColor(out, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 88])


def rgb(hexstr):
    hexstr = hexstr.lstrip("#")
    return np.array([int(hexstr[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)


# ---------------------------------------------------------------- noise / paper

def noise(h, w, cell, rng):
    gh, gw = max(2, h // cell + 2), max(2, w // cell + 2)
    g = rng.random((gh, gw)).astype(np.float32)
    return cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC)


PAPERS = {
    "white": "#f4f3ef",
    "cream": "#efe4cc",
    "kraft": "#c49a6c",
    "gray": "#b9bcbf",
    "newsprint": "#dcd6c4",
    "black": "#1d1d1f",
}


def paper(kind, h, w, rng):
    base = rgb(PAPERS[kind])
    n = 0.5 * noise(h, w, 60, rng) + 0.3 * noise(h, w, 9, rng) + 0.2 * rng.random((h, w)).astype(np.float32)
    shade = 1 + (n - 0.5) * (0.09 if kind != "black" else 0.25)
    img = base[None, None, :] * shade[..., None]
    tooth = 0.6 * noise(h, w, 3, rng) + 0.4 * rng.random((h, w)).astype(np.float32)
    return np.clip(img, 0, 1), tooth


# ---------------------------------------------------------------- scenes

def scene_landscape(w, h):
    s = w / 1280
    return [
        ("rect", (0, 0, w, h * 0.55), "#6fb7e9"),
        ("circle", (w * 0.8, h * 0.18, 80 * s), "#ffd23f"),
        ("poly", [(0, h * 0.62), (w * 0.3, h * 0.42), (w * 0.6, h * 0.6), (w, h * 0.45), (w, h), (0, h)], "#4caf50"),
        ("poly", [(0, h * 0.8), (w * 0.45, h * 0.66), (w, h * 0.82), (w, h), (0, h)], "#2e7d32"),
        ("rect", (w * 0.18, h * 0.52, w * 0.2, h * 0.22), "#d84315"),
        ("poly", [(w * 0.16, h * 0.52), (w * 0.28, h * 0.38), (w * 0.4, h * 0.52)], "#6d4c41"),
        ("rect", (w * 0.26, h * 0.63, w * 0.05, h * 0.11), "#3e2723"),
        ("rect", (w * 0.68, h * 0.5, w * 0.03, h * 0.18), "#5d4037"),
        ("circle", (w * 0.695, h * 0.46, 70 * s), "#1b5e20"),
    ]


def scene_flower(w, h):
    s = w / 1280
    cx, cy = w * 0.5, h * 0.4
    out = [("rect", (0, 0, w, h), "#fff3e0"),
           ("rect", (cx - 10 * s, cy, 20 * s, h * 0.6), "#388e3c"),
           ("ellipse", (cx - 90 * s, h * 0.72, 90 * s, 35 * s, -0.5), "#43a047"),
           ("ellipse", (cx + 90 * s, h * 0.62, 90 * s, 35 * s, 0.5), "#43a047")]
    for i in range(8):
        a = i * math.pi / 4
        out.append(("ellipse", (cx + math.cos(a) * 120 * s, cy + math.sin(a) * 120 * s, 110 * s, 55 * s, a), "#e91e63" if i % 2 else "#f06292"))
    out.append(("circle", (cx, cy, 75 * s), "#fbc02d"))
    out.append(("circle", (cx, cy, 35 * s), "#f57f17"))
    return out


def scene_abstract(w, h):
    rng = random.Random(7)
    cols = ["#264653", "#2a9d8f", "#e9c46a", "#f4a261", "#e76f51", "#8ecae6", "#6a4c93"]
    out = [("rect", (0, 0, w, h), "#f1faee")]
    for i in range(14):
        c = cols[i % len(cols)]
        kind = rng.choice(["circle", "rect", "poly"])
        x, y = rng.uniform(0, w), rng.uniform(0, h)
        r = rng.uniform(60, 220) * w / 1280
        if kind == "circle":
            out.append(("circle", (x, y, r), c))
        elif kind == "rect":
            out.append(("rect", (x - r, y - r * 0.6, 2 * r, 1.2 * r), c))
        else:
            out.append(("poly", [(x + r * math.cos(t), y + r * math.sin(t)) for t in [rng.uniform(0, 6.28) for _ in range(3)]], c))
    return out


def scene_fruit(w, h):
    s = w / 1280
    return [
        ("rect", (0, 0, w, h * 0.62), "#ffe0b2"),
        ("rect", (0, h * 0.62, w, h * 0.38), "#8d6e63"),
        ("ellipse", (w * 0.5, h * 0.7, 380 * s, 90 * s, 0), "#90a4ae"),
        ("circle", (w * 0.38, h * 0.55, 110 * s), "#c62828"),
        ("circle", (w * 0.6, h * 0.56, 105 * s), "#ff9800"),
        ("ellipse", (w * 0.5, h * 0.45, 170 * s, 55 * s, -0.3), "#fdd835"),
        ("circle", (w * 0.48, h * 0.62, 70 * s), "#7cb342"),
        ("rect", (w * 0.375, h * 0.42, 8 * s, 30 * s), "#4e342e"),
    ]


SCENES = {"landscape": scene_landscape, "flower": scene_flower, "abstract": scene_abstract, "fruit": scene_fruit}


# ---------------------------------------------------------------- drawing helpers

def path(ctx, shape):
    kind, g = shape[0], shape[1]
    ctx.new_path()
    if kind == "rect":
        ctx.rectangle(*g)
    elif kind == "circle":
        ctx.arc(g[0], g[1], g[2], 0, 2 * math.pi)
    elif kind == "ellipse":
        x, y, rx, ry, a = g
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(a)
        ctx.scale(rx, ry)
        ctx.arc(0, 0, 1, 0, 2 * math.pi)
        ctx.restore()
    elif kind == "poly":
        ctx.move_to(*g[0])
        for p in g[1:]:
            ctx.line_to(*p)
        ctx.close_path()


def coverage(w, h, draw):
    surf = cairo.ImageSurface(cairo.FORMAT_A8, w, h)
    ctx = cairo.Context(surf)
    ctx.set_source_rgba(0, 0, 0, 1)
    draw(ctx)
    stride = surf.get_stride()
    a = np.frombuffer(surf.get_data(), np.uint8).reshape(h, stride)[:, :w]
    return a.astype(np.float32) / 255


def strokes_fill(ctx, shape, width, spacing, angle, rng, jitter):
    path(ctx, shape)
    ctx.clip()
    x1, y1, x2, y2 = ctx.clip_extents()
    cx, cy = (x1 + x2) / 2, (y1 + y2) / 2
    r = math.hypot(x2 - x1, y2 - y1) / 2 + width
    ca, sa = math.cos(angle), math.sin(angle)
    ctx.set_line_width(width)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    t = -r
    while t < r:
        o = t + rng.uniform(-jitter, jitter)
        ax, ay = cx - sa * o - ca * r, cy + ca * o - sa * r
        bx, by = cx - sa * o + ca * r, cy + ca * o + sa * r
        ctx.move_to(ax, ay)
        ctx.line_to(bx + rng.uniform(-jitter, jitter), by + rng.uniform(-jitter, jitter))
        t += spacing
    ctx.stroke()
    ctx.reset_clip()


def outline(ctx, shape, width):
    path(ctx, shape)
    ctx.set_line_width(width)
    ctx.set_line_join(cairo.LINE_JOIN_ROUND)
    ctx.stroke()


def multiply(img, a, color):
    return img * (1 - a[..., None] + a[..., None] * color[None, None, :])


def over(img, a, color):
    return img * (1 - a[..., None]) + color[None, None, :] * a[..., None]


# ---------------------------------------------------------------- media

def medium_paint(img, tooth, shapes, rng, w, h):
    for sh in shapes:
        a = coverage(w, h, lambda c, sh=sh: (path(c, sh), c.fill()))
        img = over(img, a * 0.97, rgb(sh[2]))
    return img


def medium_marker(img, tooth, shapes, rng, w, h):
    for sh in shapes:
        ang = rng.uniform(-0.4, 0.4)
        a = coverage(w, h, lambda c, sh=sh: strokes_fill(c, sh, 26, 22, ang, rng, 2))
        a = np.clip(a * 0.75 + cv2.GaussianBlur(a, (0, 0), 1.2) * 0.1, 0, 1)
        img = multiply(img, a, rgb(sh[2]))
        edge = coverage(w, h, lambda c, sh=sh: outline(c, sh, 4))
        img = multiply(img, edge * 0.85, rgb("#222222"))
    return img


def medium_crayon(img, tooth, shapes, rng, w, h):
    for sh in shapes:
        ang = rng.uniform(0, math.pi)
        a = coverage(w, h, lambda c, sh=sh: strokes_fill(c, sh, 16, 11, ang, rng, 4))
        wax = np.clip((tooth - 0.28) * 2.2, 0, 1)
        img = over(img, a * wax * 0.92, rgb(sh[2]))
        edge = coverage(w, h, lambda c, sh=sh: outline(c, sh, 7))
        img = over(img, edge * wax * 0.9, rgb(sh[2]) * 0.55)
    return img


def medium_pencil(img, tooth, shapes, rng, w, h):
    for sh in shapes:
        a = coverage(w, h, lambda c, sh=sh: strokes_fill(c, sh, 2.2, 5, 0.75, rng, 1.5))
        b = coverage(w, h, lambda c, sh=sh: strokes_fill(c, sh, 2.0, 7, -0.6, rng, 1.5))
        grain = np.clip((tooth - 0.2) * 1.6, 0, 1)
        img = multiply(img, np.clip(a + 0.6 * b, 0, 1) * grain * 0.7, rgb(sh[2]))
        edge = coverage(w, h, lambda c, sh=sh: outline(c, sh, 2.5))
        img = multiply(img, edge * grain * 0.8, rgb(sh[2]) * 0.6)
    return img


def medium_pastel(img, tooth, shapes, rng, w, h):
    for sh in shapes:
        a = coverage(w, h, lambda c, sh=sh: strokes_fill(c, sh, 30, 18, rng.uniform(0, 3), rng, 6))
        a = cv2.GaussianBlur(a, (0, 0), 3.5)
        dust = np.clip((tooth - 0.15) * 1.5, 0, 1)
        img = over(img, a * dust * 0.85, rgb(sh[2]))
    return img


def medium_lineart(img, tooth, shapes, rng, w, h):
    for sh in shapes:
        edge = coverage(w, h, lambda c, sh=sh: outline(c, sh, 3))
        img = over(img, edge, rgb("#111111"))
    return img


MEDIA = {
    "paint": medium_paint,
    "marker": medium_marker,
    "crayon": medium_crayon,
    "pencil": medium_pencil,
    "pastel": medium_pastel,
    "lineart": medium_lineart,
}

# which paper each medium is drawn on, rotated per scene
PAPER_FOR = {
    "paint": ["white", "cream", "kraft", "gray"],
    "marker": ["white", "white", "newsprint", "cream"],
    "crayon": ["cream", "kraft", "black", "newsprint"],
    "pencil": ["white", "cream", "gray", "newsprint"],
    "pastel": ["gray", "black", "kraft", "cream"],
    "lineart": ["white", "cream", "newsprint", "kraft"],
}


def make_art(scene, medium, paper_kind, w, h, seed):
    rng = random.Random(seed)
    nrng = np.random.default_rng(seed)
    img, tooth = paper(paper_kind, h, w, nrng)
    shapes = SCENES[scene](w, h)
    if medium != "paint":
        shapes = [s for s in shapes if not (s[0] == "rect" and s[1][2] >= w * 0.99 and s[1][3] >= h * 0.99)]
    return MEDIA[medium](img, tooth, shapes, rng, w, h)


# ---------------------------------------------------------------- floors and lighting

def floor_wood(h, w, rng):
    img = np.zeros((h, w, 3), np.float32)
    plank = 130
    for i, y in enumerate(range(0, h, plank)):
        tone = rgb("#9c6b3f") * rng.uniform(0.8, 1.15)
        grain = cv2.resize(rng.random((max(2, plank // 6), 40)).astype(np.float32), (w, plank), interpolation=cv2.INTER_CUBIC)
        img[y:y + plank] = tone * (0.85 + 0.3 * grain[: min(plank, h - y), :, None])
        img[y:y + 2] *= 0.55
    return img


def floor_carpet(h, w, rng):
    n = 0.5 * rng.random((h, w)).astype(np.float32) + 0.5 * noise(h, w, 25, rng)
    return rgb("#5b6b7a")[None, None, :] * (0.8 + 0.4 * n[..., None])


def floor_tile(h, w, rng):
    img = rgb("#d9d4cc")[None, None, :] * (0.92 + 0.12 * noise(h, w, 40, rng)[..., None])
    for x in range(0, w, 180):
        img[:, x:x + 4] *= 0.7
    for y in range(0, h, 180):
        img[y:y + 4] *= 0.7
    return img


def floor_concrete(h, w, rng):
    n = 0.6 * noise(h, w, 80, rng) + 0.25 * noise(h, w, 8, rng) + 0.15 * rng.random((h, w)).astype(np.float32)
    return rgb("#8f8f8c")[None, None, :] * (0.75 + 0.5 * n[..., None])


FLOORS = {"wood": floor_wood, "carpet": floor_carpet, "tile": floor_tile, "concrete": floor_concrete}

LIGHTS = {
    "daylight": dict(tint=(1.0, 1.0, 1.0), level=1.0, grad=0.25),
    "warm_lamp": dict(tint=(1.08, 0.86, 0.62), level=0.85, grad=0.55, spot=True),
    "cool_led": dict(tint=(0.88, 0.95, 1.08), level=1.0, grad=0.15),
    "shadow": dict(tint=(1.0, 0.98, 0.95), level=1.0, grad=0.2, shadow=True),
    "glare": dict(tint=(1.0, 1.0, 1.0), level=1.0, grad=0.2, glare=True),
    "dim": dict(tint=(1.02, 0.9, 0.75), level=0.38, grad=0.4, noise=0.035),
}


def photograph(art, floor_kind, light, quad, seed):
    rng = np.random.default_rng(seed)
    h, w = H, W
    img = FLOORS[floor_kind](h, w, rng)

    src = np.float32([[0, 0], [art.shape[1], 0], [art.shape[1], art.shape[0]], [0, art.shape[0]]])
    dst = np.float32([[x * w, y * h] for x, y in quad])
    M = cv2.getPerspectiveTransform(src, dst)
    sheet = cv2.warpPerspective(art, M, (w, h), flags=cv2.INTER_AREA)
    mask = cv2.warpPerspective(np.ones(art.shape[:2], np.float32), M, (w, h))

    shadow = cv2.GaussianBlur(np.roll(np.roll(mask, 6, 0), 5, 1), (0, 0), 8)
    img *= 1 - 0.35 * shadow[..., None]
    img = img * (1 - mask[..., None]) + sheet * mask[..., None]

    L = LIGHTS[light]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    field = 1 - L["grad"] * (xx / w * 0.6 + yy / h * 0.4)
    if L.get("spot"):
        d = np.hypot(xx - w * 0.3, yy - h * 0.25) / w
        field = np.clip(1.25 - 1.1 * d, 0.25, 1.3)
    if L.get("shadow"):
        band = np.zeros((h, w), np.float32)
        cv2.fillPoly(band, [np.int32([[w * 0.45, 0], [w * 0.75, 0], [w * 0.5, h], [w * 0.15, h]])], 1.0)
        field *= 1 - 0.5 * cv2.GaussianBlur(band, (0, 0), 25)
    img *= (field * L["level"])[..., None] * np.float32(L["tint"])[None, None, :]
    if L.get("glare"):
        g = np.exp(-(((xx - w * 0.62) / (w * 0.09)) ** 2 + ((yy - h * 0.4) / (h * 0.07)) ** 2))
        img += 0.75 * g[..., None]
    if L.get("noise"):
        img += rng.normal(0, L["noise"], img.shape).astype(np.float32)
    return np.clip(img, 0, 1)


QUADS = [
    [(0.18, 0.14), (0.82, 0.12), (0.86, 0.88), (0.14, 0.86)],
    [(0.25, 0.22), (0.78, 0.18), (0.95, 0.9), (0.06, 0.94)],
    [(0.1, 0.2), (0.7, 0.08), (0.92, 0.7), (0.3, 0.92)],
    [(0.3, 0.1), (0.72, 0.14), (0.8, 0.9), (0.2, 0.86)],
]


def main():
    scenes = list(SCENES)
    count = 0
    for si, scene in enumerate(scenes):
        for medium, papers in PAPER_FOR.items():
            pk = papers[si % len(papers)]
            img = make_art(scene, medium, pk, W, H, seed=si * 100 + len(medium))
            save(os.path.join(HERE, "art", f"{scene}_{medium}_{pk}.jpg"), img)
            count += 1

    big = make_art("landscape", "crayon", "cream", 3840, 2160, seed=999)
    save(os.path.join(HERE, "art", "big_4k_landscape_crayon_cream.jpg"), big)
    count += 1

    shots = [
        ("landscape", "crayon", "wood", "daylight"),
        ("landscape", "pencil", "carpet", "warm_lamp"),
        ("flower", "marker", "tile", "cool_led"),
        ("flower", "pastel", "concrete", "shadow"),
        ("abstract", "paint", "wood", "glare"),
        ("abstract", "crayon", "carpet", "dim"),
        ("fruit", "pencil", "tile", "daylight"),
        ("fruit", "marker", "wood", "warm_lamp"),
        ("landscape", "lineart", "concrete", "cool_led"),
        ("flower", "crayon", "wood", "shadow"),
        ("abstract", "pastel", "tile", "glare"),
        ("fruit", "lineart", "carpet", "dim"),
    ]
    for i, (scene, medium, floor_kind, light) in enumerate(shots):
        si = scenes.index(scene)
        pk = PAPER_FOR[medium][si % 4]
        art = make_art(scene, medium, pk, W, H, seed=si * 100 + len(medium))
        photo = photograph(art, floor_kind, light, QUADS[i % len(QUADS)], seed=i)
        save(os.path.join(HERE, "floor", f"{scene}_{medium}_{floor_kind}_{light}.jpg"), photo)
        count += 1
    print(count, "images written")


if __name__ == "__main__":
    main()
