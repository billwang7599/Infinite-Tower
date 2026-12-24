"""Where everything lies in the trees' two pictures, shared by what paints them and what models with them."""

CELL_PX = 512
"""The leaf atlas (tree-leaves): 4 x 2 square cells, each (column, row) from the top left."""
ATLAS = {
    "oak-a": (0, 0), "oak-b": (1, 0), "autumn": (2, 0), "birch": (3, 0),
    "pine-a": (0, 1), "pine-b": (1, 1), "cypress": (2, 1), "lichen": (3, 1),
}
COLUMNS, ROWS = 4, 2

"""The bark picture (tree-bark): columns side by side, each once round a trunk, repeating up it."""
BARKS = ("oak", "birch", "pine", "dead")
BARK_PX = (1024, 512)


def leaf_uv(cell, x, y):
    """(x, y) in the cell, foot up and 0..1, as a glTF-to-Blender uv (v from the bottom)."""
    c, r = ATLAS[cell]
    pad = 0.004
    x, y = pad + x * (1 - 2 * pad), pad + y * (1 - 2 * pad)
    return ((c + x) / COLUMNS, 1 - (r + 1 - y) / ROWS)


def bark_uv(bark, round_, up):
    k = BARKS.index(bark)
    pad = 0.02
    return ((k + pad + round_ * (1 - 2 * pad)) / len(BARKS), up)
