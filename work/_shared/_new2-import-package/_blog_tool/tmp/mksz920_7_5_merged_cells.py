# -*- coding: utf-8 -*-
"""Merged-cell handling for Excel ingestion (stdlib only, Python 3.7).

Lesson approach (doc_parse.read_and_process_excel): for every merged range,
remember its start (top-left) and end (bottom-right), then fill every cell
inside the range with the top-left value. Coordinates are 1-based (row, col)
like openpyxl. The grid below SIMULATES what openpyxl returns for a lodging
allowance sheet with two horizontally merged ranges.
"""
GRID = [
    [u"职级", u"一线城市", u"二线城市"],
    [u"部门经理", None, None],
    [u"普通员工", None, None],
]
# ((top-left row, col), (bottom-right row, col), merged content)
MERGED = [
    ((2, 2), (2, 3), u"500 元/晚"),
    ((3, 2), (3, 3), u"350 元/晚"),
]


def fill_merged(grid, merged):
    """Return a copy of grid with every merged range filled uniformly."""
    grid = [row[:] for row in grid]
    for (r1, c1), (r2, c2), value in merged:
        for r in range(r1, r2 + 1):
            for c in range(c1, c2 + 1):
                grid[r - 1][c - 1] = value
    return grid


def to_markdown(grid):
    """Render the filled grid as a markdown table chunk."""
    lines = []
    for row in grid:
        cells = [u"" if v is None else v for v in row]
        lines.append(u"| " + u" | ".join(cells) + u" |")
        if len(lines) == 1:
            lines.append(u"|" + u" --- |" * len(grid[0]))
    return u"\n".join(lines)


if __name__ == u"__main__":
    print("=== before fill: openpyxl view of merged cells ===")
    for row in GRID:
        print("  {}".format(row))
    filled = fill_merged(GRID, MERGED)
    print("=== after fill: every cell in range holds the value ===")
    for row in filled:
        print("  {}".format(row))
    print("=== markdown chunk fed into the vector store ===")
    print(to_markdown(filled))
