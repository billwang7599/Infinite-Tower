"""The trees' own colours, sRGB: neighbouring greens round the palette's ramps (client/src/visuals/regions/palette.ts),
sunlit warm yellow-green to cool blue-green shade, each kind its own."""

RAMPS = {  # light, mid, shade
    "oak": ("#97b068", "#6c8f50", "#43653f"),
    "birch": ("#afc074", "#88a45a", "#5a7a48"),
    "autumn": ("#e2b057", "#c07f38", "#874d2c"),
    "pine": ("#86a06a", "#567a52", "#345442"),
    "cypress": ("#7d9c5c", "#527849", "#31533b"),
    "twig": ("#7d7a56", "#5d5b3e", "#3f412e"),
    "deadtwig": ("#a89a88", "#7f7264", "#574d45"),
    "lichen": ("#b3bd92", "#8b9a70", "#5f7053"),
}


def srgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def tone(ramp, t):
    """-1 the ramp's shade, 0 its mid, 1 its light."""
    light, mid, shade = (srgb(c) for c in RAMPS[ramp])
    t = max(-1.0, min(1.0, t))
    far = light if t >= 0 else shade
    return tuple(m + (f - m) * abs(t) for m, f in zip(mid, far))
