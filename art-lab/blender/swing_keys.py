"""The sword swings' keys, for swing_clips.py to put on the rig (plain Python: no Blender needed to read or edit).

Every clip is (phases, keys): `phases` its reference swing's start, drive, going live, end of the live window and
end, in seconds (the sword's own swing at the minimum strength, in whole 60 Hz steps as the game counts them; the
client stretches each phase to the swing actually playing, so these never decide a timing); `keys` (time, key).

A key: `hand` where the sword hand is (m); `blade` which way the blade points from it (any length); `body` Euler
radians in the game's convention for the posed joints. Coordinates are the game's: metres, feet at 0, +x the body's
right, +y up, +z ahead. Written for the right hand; the client mirrors them for the left. Ways are named as their
swinger sees them ("trbl": top right to bottom left), so a way starts on its first letters' side.
"""
import math

PHASES = {
    # shared/src/weapons/tables.ts, the shortsword: windupTime, liveTime, recoverTime; the drive at 0.6 of the wind-up.
    "light": [0, 24 / 60, 41 / 60, 49 / 60, 55 / 60],
    "heavy": [0, 40 / 60, 66 / 60, 75 / 60, 91 / 60],
    "stab": [0, 19 / 60, 32 / 60, 40 / 60, 46 / 60],
}

# The neck turns back against the chest's twist so the eyes stay on the target. A key without a body entry holds
# the joints at 0.
GUARD = {"hand": (0.14, 0.78, 0.22), "blade": (0.25, 0.7, 0.65), "body": {}}


def coil(turn, lean, back_knee=0.12, front=0.18):
    """The body turned `turn` toward the sword side (shared hips 0.4, spine 0.3, chest 0.3), leaning `lean` back."""
    return {
        "hips": (0, 0.4 * turn, 0), "spine": (0, 0.3 * turn, 0), "chest": (0, 0.3 * turn, 0),
        "neck": (-0.4 * lean, -0.85 * turn, 0), "root": (lean, 0, 0),
        "thigh.R": (0.5 * back_knee, 0, 0.04), "shin.R": (back_knee, 0, 0),
        "thigh.L": (-front, 0, -0.04), "shin.L": (2 * front * 0.8, 0, 0),
    }


def unit(v):
    m = math.sqrt(sum(c * c for c in v)) or 1
    return tuple(c / m for c in v)


def lerp(a, b, k):
    return tuple(x + (y - x) * k for x, y in zip(a, b))


# Where a way starts, as its swinger sees it: x right, y up (shared SCREEN_DIR, from the swinger's side).
R = math.sqrt(0.5)
START = {
    "lr": (-1, 0), "rl": (1, 0), "tb": (0, 1), "tlbr": (-R, R), "trbl": (R, R), "brtl": (R, -R), "bltr": (-R, -R),
}


def turned(start, rad):
    """The blade `rad` round its cut's arc from pointing out to the start's side (0) through straight ahead (pi/2)."""
    return unit((start[0] * math.cos(rad), start[1] * math.cos(rad), math.sin(rad)))


# Each way's ends, for the right hand. `wound`: at the drive, the hand and the blade drawn back past its start (the
# body's turn toward the sword side and lean back with it); `done`: at the swing's end. A backhand (from the left)
# winds up with the hand across before the chest, where the right arm reaches; a rising cut from low at the side.
WAYS = {
    "tb": {
        "wound": {"hand": (0.24, 1.06, 0.0), "blade": (0.06, 0.66, -0.75), "turn": 0.3, "lean": -0.12},
        # Ends steepest, so the tip never lifts again on its way down; the drive drops the hand sooner. Its heavy
        # winds up with the body alone: a blade drawn further behind the head rises back into view as it comes over.
        "done": {"hand": (0.07, 0.6, 0.32), "blade": (0.03, -0.9, 0.43), "turn": -0.12, "lean": 0.24},
        "driveAlong": 0.2, "heavyBackRad": 0.0,
    },
    "tlbr": {
        "wound": {"hand": (-0.03, 1.0, 0.17), "blade": (-0.62, 0.64, -0.3), "turn": -0.55, "lean": -0.08},
        "done": {"hand": (0.3, 0.67, 0.22), "blade": (0.76, -0.58, 0.2), "turn": 0.45, "lean": 0.15},
    },
    "lr": {
        "wound": {"hand": (-0.05, 0.92, 0.19), "blade": (-0.76, 0.58, -0.12), "turn": -0.6, "lean": -0.06},
        "done": {"hand": (0.36, 0.8, 0.2), "blade": (0.95, -0.05, 0.25), "turn": 0.5, "lean": 0.1},
    },
    "bltr": {
        "wound": {"hand": (-0.02, 0.62, 0.22), "blade": (-0.7, -0.5, -0.2), "turn": -0.5, "lean": 0.1},
        "done": {"hand": (0.3, 1.0, 0.15), "blade": (0.66, 0.7, 0.05), "turn": 0.4, "lean": -0.08},
    },
    "brtl": {
        "wound": {"hand": (0.3, 0.6, 0.06), "blade": (0.55, -0.75, -0.2), "turn": 0.5, "lean": 0.1},
        "done": {"hand": (-0.06, 1.0, 0.2), "blade": (-0.62, 0.72, 0.1), "turn": -0.45, "lean": -0.08},
    },
}

# Through a slash, as shares of the way from its wound-up hand to its last: at the wind-up's middle, the drive, the
# drive's middle, going live, the live window's middle, its end and the swing's end; the hand's depth (m) at each
# from going live on.
HAND_ALONG = (0, 0.12, 0.44, 0.71, 0.93, 1)
HAND_Z = (0.3, 0.35, 0.32)
# The blade's turn round its arc (rad) from the drive's middle to the live window's end.
BLADE_RAD = (0.25, 0.93, 1.8, 2.7)
# A heavy: drawn back this much further (rad, the hand `heavyBackM` further back), the body turned and leant this many
# times as far, and swung on past its end by this share of the light's follow-through.
HEAVY = {"backRad": 0.3, "backM": 0.0, "turn": 1.2, "lean": 1.5, "over": 1.15}


def back(blade, start, rad):
    """`blade` turned `rad` further back round its cut's arc, away from where it sweeps."""
    b = unit(blade)
    flat = math.hypot(b[0], b[1])
    if flat < 1e-6:
        return b
    a = math.atan2(b[2], flat) - rad
    return unit((b[0] / flat * math.cos(a), b[1] / flat * math.cos(a), math.sin(a)))


def slash(way, attack):
    """A slash's keys from its way's ends: the hand slides from its wound-up place to its last, the blade turns round."""
    p, s, w, d = PHASES[attack], START[way], dict(WAYS[way]["wound"]), dict(WAYS[way]["done"])
    if attack == "heavy":
        w["hand"] = (w["hand"][0], w["hand"][1], w["hand"][2] - HEAVY["backM"])
        w["blade"] = back(w["blade"], s, WAYS[way].get("heavyBackRad", HEAVY["backRad"]))
        w["turn"] *= HEAVY["turn"]
        w["lean"] *= HEAVY["lean"]
        d["turn"] *= HEAVY["over"]
        d["lean"] *= HEAVY["over"]
    at = lambda k: lerp(w["hand"], d["hand"], k)  # noqa: E731
    windup_mid, drive_mid, live_mid = 0.65 * p[1], p[1] + 0.636 * (p[2] - p[1]), (p[2] + p[3]) / 2
    T, L, Te, Le = w["turn"], w["lean"], d["turn"], d["lean"]
    end_blade = unit(d["blade"])
    return [
        (p[0], GUARD),
        (windup_mid, {"hand": lerp(GUARD["hand"], w["hand"], 0.88), "blade": lerp(unit(GUARD["blade"]), unit(w["blade"]),
                                                                                  0.85), "body": coil(0.85 * T, 0.8 * L)}),
        (p[1], {"hand": w["hand"], "blade": w["blade"], "body": coil(T, L)}),
        (drive_mid, {"hand": (*at(WAYS[way].get("driveAlong", HAND_ALONG[1]))[:2], w["hand"][2] + 0.17),
                     "blade": lerp(turned(s, BLADE_RAD[0]), unit(w["blade"]), 0.35), "body": coil(0.38 * T, 0.2 * L)}),
        (p[2], {"hand": (*at(HAND_ALONG[2])[:2], HAND_Z[0]), "blade": turned(s, BLADE_RAD[1]),
                "body": coil(0.17 * Te, 0.4 * Le, 0.06, 0.3)}),
        (live_mid, {"hand": (*at(HAND_ALONG[3])[:2], HAND_Z[1]), "blade": turned(s, BLADE_RAD[2]),
                    "body": coil(0.58 * Te, 0.8 * Le, 0.04, 0.38)}),
        (p[3], {"hand": (*at(HAND_ALONG[4])[:2], HAND_Z[2]), "blade": lerp(turned(s, BLADE_RAD[3]), end_blade, 0.5),
                "body": coil(0.92 * Te, Le, 0.02, 0.42)}),
        (p[4], {"hand": d["hand"], "blade": d["blade"], "body": coil(Te, Le, 0.02, 0.42)}),
    ]


L = PHASES["light"]
# The two the user played and kept, as they were authored by hand.
KEPT = {
    # Forehand diagonal: top right to bottom left as the swinger sees it, the blade cocked up past the right shoulder.
    "trbl": [
        (L[0], GUARD),
        (0.26, {"hand": (0.29, 1.0, 0.02), "blade": (0.55, 0.7, -0.3), "body": coil(0.55, -0.08)}),
        (L[1], {"hand": (0.32, 1.04, -0.03), "blade": (0.58, 0.64, -0.4), "body": coil(0.65, -0.1)}),
        (0.58, {"hand": (0.27, 1.0, 0.14), "blade": (0.62, 0.74, 0.25), "body": coil(0.25, -0.02)}),
        (L[2], {"hand": (0.14, 0.88, 0.3), "blade": (0.42, 0.42, 0.8), "body": coil(-0.1, 0.06, 0.06, 0.3)}),
        (0.75, {"hand": (0.03, 0.77, 0.35), "blade": (-0.2, -0.2, 1.0), "body": coil(-0.35, 0.12, 0.04, 0.38)}),
        (L[3], {"hand": (-0.06, 0.69, 0.32), "blade": (-0.72, -0.6, 0.38), "body": coil(-0.55, 0.16, 0.02, 0.42)}),
        (L[4], {"hand": (-0.09, 0.67, 0.27), "blade": (-0.78, -0.6, 0.15), "body": coil(-0.6, 0.15, 0.02, 0.42)}),
    ],
    # Forehand horizontal: right to left; cocked up past the right shoulder (a wrist can't lay it flat and back there),
    # it levels out on the way in.
    "rl": [
        (L[0], GUARD),
        (0.26, {"hand": (0.33, 0.94, 0.06), "blade": (0.72, 0.66, -0.04), "body": coil(0.6, -0.06)}),
        (L[1], {"hand": (0.35, 0.95, 0.03), "blade": (0.78, 0.6, -0.1), "body": coil(0.7, -0.08)}),
        (0.58, {"hand": (0.29, 0.9, 0.17), "blade": (0.93, 0.15, 0.34), "body": coil(0.3, -0.02)}),
        (L[2], {"hand": (0.16, 0.85, 0.3), "blade": (0.5, 0.06, 0.86), "body": coil(-0.1, 0.04, 0.06, 0.3)}),
        (0.75, {"hand": (0.02, 0.83, 0.34), "blade": (-0.3, 0.0, 1.0), "body": coil(-0.4, 0.08, 0.04, 0.36)}),
        (L[3], {"hand": (-0.1, 0.81, 0.29), "blade": (-0.88, -0.04, 0.48), "body": coil(-0.62, 0.1, 0.02, 0.4)}),
        (L[4], {"hand": (-0.14, 0.8, 0.22), "blade": (-0.96, -0.06, 0.2), "body": coil(-0.68, 0.1, 0.02, 0.4)}),
    ],
}
# The kept two's ends, so their heavies are drawn from the same places.
WAYS["trbl"] = {
    "wound": {"hand": (0.32, 1.04, -0.03), "blade": (0.58, 0.64, -0.4), "turn": 0.65, "lean": -0.1},
    "done": {"hand": (-0.09, 0.67, 0.27), "blade": (-0.78, -0.6, 0.15), "turn": -0.6, "lean": 0.15},
}
WAYS["rl"] = {
    "wound": {"hand": (0.35, 0.95, 0.03), "blade": (0.78, 0.6, -0.1), "turn": 0.7, "lean": -0.08},
    "done": {"hand": (-0.14, 0.8, 0.22), "blade": (-0.96, -0.06, 0.2), "turn": -0.68, "lean": 0.1},
}

S = PHASES["stab"]
# The stab: the hand drawn back low at the hip, point ahead, the body turned to load it; then driven straight out
# from the chest as the front knee takes the weight.
STAB = [
    (S[0], GUARD),
    (0.65 * S[1], {"hand": (0.23, 0.72, 0.08), "blade": (0.06, 0.3, 0.95), "body": coil(0.3, -0.05)}),
    (S[1], {"hand": (0.25, 0.69, 0.03), "blade": (0.05, 0.26, 0.96), "body": coil(0.42, -0.07)}),
    (S[1] + 0.636 * (S[2] - S[1]), {"hand": (0.17, 0.78, 0.2), "blade": (0.02, 0.14, 0.99),
                                     "body": coil(0.15, 0.02, 0.08, 0.26)}),
    (S[2], {"hand": (0.08, 0.84, 0.36), "blade": (-0.02, 0.07, 1.0), "body": coil(-0.2, 0.1, 0.04, 0.36)}),
    ((S[2] + S[3]) / 2, {"hand": (0.05, 0.85, 0.4), "blade": (-0.02, 0.06, 1.0), "body": coil(-0.28, 0.13, 0.02, 0.42)}),
    (S[3], {"hand": (0.05, 0.85, 0.38), "blade": (-0.01, 0.08, 1.0), "body": coil(-0.26, 0.12, 0.02, 0.42)}),
    (S[4], {"hand": (0.08, 0.83, 0.33), "blade": (0.03, 0.16, 0.99), "body": coil(-0.2, 0.1, 0.02, 0.4)}),
]


# --- two hands on the hilt ----------------------------------------------------------------------------------------
# One blade held in both hands (a lone blade, a greatsword). Both arms must reach the hilt, so the hands can't follow
# a one-handed cut out to the side; pinned before the chest while the blade sweeps wide, the wrists bend backward. So
# the hilt rides before the chest and shifts toward where the blade points (in the chest's turned frame): up and over
# the shoulder as the blade is cocked back, out to the side it sweeps to, with the blade's sideways reach narrowed.
# The medium body's places, in m (as swing_clips.py's rig): its sword shoulder and the arm's reach.
SHOULDER = (7 * 1.8 / 64, 28.4 * 1.8 / 64, 0.0)
REACH = 13.2 * 1.8 / 64
OFF_GRIP_M = 0.1  # client person/pose.ts OFF_GRIP_M: the other hand this far down the grip from the sword hand
TWO = {
    # The body turns this share as far as a one-handed swing's (both arms stay before the chest).
    "turn": 1.25,
    # The hilt's middle before the chest at rest, in shares of reach from the chest's middle at shoulder height.
    "mid": (-0.03, -0.15, 0.6),
    # How far (shares of reach) the hilt follows the blade's way, per axis of the chest's frame.
    "toward": (0.15, 0.4, 0.2),
    # The hilt goes this much further ahead (shares of reach) as the blade points out to a side, so the arm reaching
    # across clears the chest.
    "out": 0.4,
    # Each hand stays within this share of its arm's reach of its shoulder, so both always hold the hilt.
    "reach": 0.93,
    # The blade's sideways lean (x in the chest's frame) is kept to this share: a narrower arc.
    "across": 0.3,
}
TURNING = ("hips", "spine", "chest", "neck")


def turn_of(body):
    return sum(body.get(name, (0, 0, 0))[1] for name in ("hips", "spine", "chest"))


def spun(v, rad):
    """`v` turned `rad` about y, as the client turns the hilt with the body (person/pose.ts gripBoth)."""
    c, s = math.cos(rad), math.sin(rad)
    return (v[0] * c + v[2] * s, v[1], v[2] * c - v[0] * s)


def two_handed_key(k):
    """A one-handed key held in both hands: the body turned less, the blade narrowed, the hilt moved to suit it."""
    body = {name: ((r[0], r[1] * TWO["turn"], r[2]) if name in TURNING else r) for name, r in k["body"].items()}
    t, lean = turn_of(body), body.get("root", (0, 0, 0))[0]
    b = spun(leant(unit(k["blade"]), -lean), -t)  # the blade in the chest's frame
    b = unit((b[0] * TWO["across"], b[1], b[2]))
    (mx, my, mz), (wx, wy, wz) = TWO["mid"], TWO["toward"]
    hilt = within_reach((REACH * (mx + wx * b[0]), REACH * (my + wy * b[1]),
                         REACH * (mz + wz * b[2] + TWO["out"] * abs(b[0]))), b)
    hilt, blade = spun(hilt, t), spun(b, t)
    # The clip's hand is the sword hand's, half the grip up the blade from the hilt's middle; placed in the leaning
    # body's frame, then leant with it (a key's hand and blade are the world's: the bake takes the lean back out).
    hand = (hilt[0] + blade[0] * OFF_GRIP_M / 2, SHOULDER[1] + hilt[1] + blade[1] * OFF_GRIP_M / 2,
            hilt[2] + blade[2] * OFF_GRIP_M / 2)
    return {"hand": leant(hand, lean), "blade": leant(blade, lean), "body": body}


def within_reach(hilt, b):
    """The hilt (chest's frame, from its middle at shoulder height) drawn in toward the chest until each hand on it is
    within `reach` of its shoulder: the sword hand half the grip up the blade, the other half down."""
    rest = (0.0, TWO["mid"][1] * REACH, 0.45 * REACH)
    for _ in range(40):
        hands = ((1, 1), (-1, -1))  # (its shoulder's side, which way along the blade from the hilt's middle)
        if all(math.dist((SHOULDER[0] * side, 0, 0), tuple(h + c * along * OFF_GRIP_M / 2 for h, c in zip(hilt, b)))
               <= TWO["reach"] * REACH for side, along in hands):
            break
        hilt = lerp(hilt, rest, 0.1)
    return hilt


def leant(v, rad):
    """`v` leant `rad` forward about the feet, as the root joint's x turn leans the body."""
    c, s = math.cos(rad), math.sin(rad)
    return (v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c)


def all_clips():
    """Every clip by its id ("light.tb", "heavy.rl", "stab", and "two.light.tb" ... for both hands): (phases, keys)."""
    out = {}
    for attack in ("light", "heavy"):
        for way in START:
            keys = KEPT[way] if attack == "light" and way in KEPT else slash(way, attack)
            out[f"{attack}.{way}"] = (PHASES[attack], keys)
    out["stab"] = (PHASES["stab"], STAB)
    for clip, (phases, keys) in list(out.items()):
        out[f"two.{clip}"] = (phases, [(t, two_handed_key(k)) for t, k in keys])
    return out
