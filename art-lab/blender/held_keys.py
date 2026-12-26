"""The held and interrupted fight motions' keys, for held_clips.py to put on the rig (plain Python, as swing_keys.py).

These aren't swings with a fixed shape in time: each clip is (kind, phases, keys) and the client times it by what it
is playing for, never the other way round.
- "hold" (a held block, a daze): `phases` [0, settled, loop end]. The way in, 0 to settled, is stretched to the
  guard's own shift time (or played as is); from settled to the loop end it loops while held, subtly.
- "span" (a dodge, a stagger, a push-back, a perfect block, a swing parry): `phases` [0, end]; played over the
  dodge's, the stagger's or the reaction's existing duration.

A key: `body` Euler radians in the game's convention for the posed joints (as swing_keys.py: +x pitches forward, +y
turns toward the right, +z rolls the top toward the left); `carry` how everything held (the sword, the other hand, a
shield) is moved as one, so the hands never part from the hilt or from each other: `at` (m, +x right, +y up, +z
ahead, in the root's frame) and `turn` (Euler radians, the same convention) about the sword hand. The guard's own
shape stays the game's (client/src/visuals/battle/guard.ts); a clip only moves it. Written for the right hand; the
client mirrors them for the left. A key without an entry holds it at 0.
"""


def crouch(c):
    """A thigh forward by c and its knee bent by 2c keeps the foot under the hip."""
    return {"thigh.R": (-c, 0, 0), "thigh.L": (-c, 0, 0), "shin.R": (2 * c, 0, 0), "shin.L": (2 * c, 0, 0)}


def body(c=0.0, **joints):
    out = crouch(c)
    for name, v in joints.items():
        name = name.replace("_R", ".R").replace("_L", ".L")
        base = out.get(name, (0, 0, 0))
        out[name] = tuple(a + b for a, b in zip(base, v))
    return out


def carry(at=(0, 0, 0), turn=(0, 0, 0)):
    return {"at": at, "turn": turn}


STILL = {"body": {}, "carry": carry()}

# --- the held block --------------------------------------------------------------------------------------------
# Settles into a crouch behind the guard, the shoulders a little forward and the head up to look over it; the guard
# is set with a small push forward that settles back. Held, it breathes: the crouch sinks a little and the guard dips.
SETTLED = body(0.25, root=(-0.04, 0, 0), spine=(0.03, 0, 0), chest=(0.05, 0, 0), neck=(-0.08, 0, 0))
BLOCK = ("hold", [0, 0.12, 2.52], [
    (0, STILL),
    (0.07, {"body": body(0.27, root=(-0.03, 0, 0), spine=(0.03, 0, 0), chest=(0.06, 0, 0), neck=(-0.07, 0, 0)),
            "carry": carry((0, 0.004, 0.015), (0.03, 0, 0))}),
    (0.12, {"body": SETTLED, "carry": carry()}),
    (1.32, {"body": body(0.275, root=(-0.035, 0, 0), spine=(0.035, 0, 0), chest=(0.065, 0, 0), neck=(-0.085, 0, 0)),
            "carry": carry((0, -0.008, -0.006), (0.02, 0, 0))}),
    (2.52, {"body": SETTLED, "carry": carry()}),
])

# --- the dodge (PLAYER.dodge.duration, 0.42 s) -------------------------------------------------------------------
# Three ways, blended by where the dodge goes: ahead, back, and to the right (mirrored for the left). Each pushes off,
# is lowest and leans furthest at about 0.6 of it (as the motion made in code), and comes up again; the sword is
# drawn in close to the body while it moves.
D = 0.42
TUCK = carry((-0.02, -0.03, -0.05), (-0.1, 0, 0))
DODGE_AHEAD = ("span", [0, D], [
    (0, STILL),
    (0.15 * D, {"body": body(0.35, root=(0.3, 0, 0), spine=(0.1, 0, 0), neck=(-0.15, 0, 0)), "carry": TUCK}),
    (0.6 * D, {"body": body(0.72, root=(0.8, 0, 0), spine=(0.28, 0, 0), neck=(-0.35, 0, 0),
                            thigh_R=(0, 0, 0.28), thigh_L=(0, 0, -0.28)), "carry": TUCK}),
    (0.85 * D, {"body": body(0.42, root=(0.35, 0, 0), spine=(0.12, 0, 0), neck=(-0.18, 0, 0),
                             thigh_R=(0, 0, 0.1), thigh_L=(0, 0, -0.1)), "carry": carry((0, -0.01, -0.02))}),
    (D, {"body": body(0.2, root=(0.12, 0, 0), spine=(0.04, 0, 0), neck=(-0.05, 0, 0)), "carry": carry()}),
])
DODGE_BACK = ("span", [0, D], [
    (0, STILL),
    (0.15 * D, {"body": body(0.3, root=(-0.18, 0, 0), chest=(0.06, 0, 0), neck=(0.1, 0, 0)), "carry": TUCK}),
    (0.6 * D, {"body": body(0.6, root=(-0.42, 0, 0), chest=(0.12, 0, 0), neck=(0.26, 0, 0),
                            thigh_R=(0, 0, 0.2), thigh_L=(0, 0, -0.2)), "carry": TUCK}),
    (0.85 * D, {"body": body(0.38, root=(-0.2, 0, 0), chest=(0.06, 0, 0), neck=(0.12, 0, 0)),
                "carry": carry((0, -0.01, -0.02))}),
    (D, {"body": body(0.18, root=(-0.06, 0, 0), neck=(0.03, 0, 0)), "carry": carry()}),
])
# Toward the right: the body leans into the way it goes (a roll toward +x is -z) and the leading leg reaches out.
DODGE_SIDE = ("span", [0, D], [
    (0, STILL),
    (0.15 * D, {"body": body(0.3, root=(0.06, 0, -0.18), hips=(0, 0.06, 0), neck=(0, 0, 0.1),
                             thigh_R=(0, 0, 0.18), thigh_L=(0, 0, -0.05)), "carry": TUCK}),
    (0.6 * D, {"body": body(0.6, root=(0.12, 0, -0.45), hips=(0, 0.1, 0), spine=(0, 0, 0.08), neck=(0, 0, 0.25),
                            thigh_R=(0, 0, 0.38), thigh_L=(0, 0, -0.08)), "carry": TUCK}),
    (0.85 * D, {"body": body(0.38, root=(0.06, 0, -0.2), hips=(0, 0.04, 0), neck=(0, 0, 0.1),
                             thigh_R=(0, 0, 0.14)), "carry": carry((0, -0.01, -0.02))}),
    (D, {"body": body(0.18, root=(0.02, 0, -0.05), neck=(0, 0, 0.02)), "carry": carry()}),
])

# --- the stagger (a share of its own duration: 1 is its end) -----------------------------------------------------
# Snapped back with the sword hand thrown up and out; the back foot steps to catch it and the body rolls away from
# the sword hand, then toward it as it rights itself.
STAGGER = ("span", [0, 1], [
    (0, STILL),
    (0.12, {"body": body(0.08, root=(-0.3, 0, 0.08), chest=(-0.1, 0, 0), neck=(-0.26, 0, 0)),
            "carry": carry((0.02, 0.04, -0.08), (-0.18, 0, 0))}),
    (0.45, {"body": body(0.14, root=(-0.32, 0, 0.03), chest=(-0.08, 0, 0), neck=(-0.2, 0, 0),
                         thigh_R=(0.26, 0, 0.04), shin_R=(0.22, 0, 0)),
            "carry": carry((0.02, 0.03, -0.07), (-0.14, 0, 0))}),
    (0.75, {"body": body(0.12, root=(-0.17, 0, -0.1), chest=(-0.04, 0, 0), neck=(-0.08, 0, 0),
                         thigh_R=(0.12, 0, 0.02), shin_R=(0.1, 0, 0)),
            "carry": carry((0.01, 0.01, -0.03), (-0.06, 0, 0))}),
    (1.0, {"body": body(0.08, root=(-0.1, 0, -0.08), neck=(-0.03, 0, 0)), "carry": carry()}),
])

# --- a daze (a stunned enemy): reeled as by a stagger, then swaying on its feet while it lasts ---------------------
DAZE = ("hold", [0, 0.3, 1.9], [
    (0, STILL),
    (0.12, {"body": body(0.1, root=(-0.3, 0, 0.1), chest=(-0.1, 0, 0), neck=(-0.25, 0, 0)),
            "carry": carry((0.02, 0.03, -0.07), (-0.15, 0, 0))}),
    (0.3, {"body": body(0.15, root=(-0.28, 0, 0.16), chest=(-0.06, 0, 0), neck=(-0.18, 0, -0.08)),
           "carry": carry((0.01, -0.02, -0.04), (-0.08, 0, 0))}),
    (1.1, {"body": body(0.15, root=(-0.24, 0, -0.16), chest=(-0.05, 0, 0), neck=(-0.16, 0, 0.08)),
           "carry": carry((-0.01, -0.03, -0.04), (-0.06, 0, 0))}),
    (1.9, {"body": body(0.15, root=(-0.28, 0, 0.16), chest=(-0.06, 0, 0), neck=(-0.18, 0, -0.08)),
           "carry": carry((0.01, -0.02, -0.04), (-0.08, 0, 0))}),
])

# --- reactions, over the client's own times for them (client/src/visuals/battle/clips/reactions.ts) -----------------
# A blocked hit pushing the guard: driven back toward the chest, its tip knocked back, the body rocking back onto the
# back foot; it comes back as the push slides out.
PUSHED = ("span", [0, 0.3], [
    (0, STILL),
    (0.06, {"body": body(0.05, root=(-0.08, 0, 0), chest=(-0.06, 0, 0), neck=(0.05, 0, 0), thigh_R=(0.1, 0, 0)),
            "carry": carry((0, 0.01, -0.07), (-0.12, 0, 0))}),
    (0.18, {"body": body(0.03, root=(-0.05, 0, 0), chest=(-0.03, 0, 0), neck=(0.03, 0, 0), thigh_R=(0.05, 0, 0)),
            "carry": carry((0, 0.004, -0.03), (-0.05, 0, 0))}),
    (0.3, STILL),
])
# A perfect block: the guard snaps forward into the blow and settles; the body sets behind it.
PERFECT = ("span", [0, 0.22], [
    (0, STILL),
    (0.04, {"body": body(0.03, root=(0.04, 0, 0), chest=(0.04, 0, 0), neck=(-0.03, 0, 0)),
            "carry": carry((0, 0.01, 0.04), (0.08, 0, 0))}),
    (0.12, {"body": body(0.02, root=(0.01, 0, 0), chest=(0.01, 0, 0)), "carry": carry((0, 0, -0.012), (-0.02, 0, 0))}),
    (0.22, STILL),
])
# A swing parry, for the one who parried: the blade beats theirs aside, across toward the other hand, and comes back.
PARRY = ("span", [0, 0.22], [
    (0, STILL),
    (0.05, {"body": body(0.02, chest=(0, -0.08, 0), spine=(0, -0.04, 0), neck=(0, 0.1, 0)),
            "carry": carry((-0.05, 0.01, 0.03), (0, -0.15, 0))}),
    (0.13, {"body": body(0.01, chest=(0, -0.03, 0), neck=(0, 0.04, 0)), "carry": carry((-0.015, 0, 0.01), (0, -0.05, 0))}),
    (0.22, STILL),
])


def all_clips():
    """Every clip by its id: (kind, phases, keys)."""
    return {
        "block": BLOCK, "dodgeAhead": DODGE_AHEAD, "dodgeBack": DODGE_BACK, "dodgeSide": DODGE_SIDE,
        "stagger": STAGGER, "daze": DAZE, "pushed": PUSHED, "perfect": PERFECT, "parry": PARRY,
    }
