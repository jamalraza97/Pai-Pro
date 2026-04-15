"""
Bottom-Left (BL) placement heuristic for nesting.
Places each piece at the lowest possible Y, then leftmost X
position that does not overlap already-placed pieces.
"""
import math
from typing import List, Tuple, Optional
from shapely.geometry import Polygon, box
from shapely.affinity import rotate, translate


CANDIDATE_STEP = 0.5   # cm grid resolution for candidate positions


def rotate_piece(polygon_coords: List[List[float]], angle_deg: float) -> Polygon:
    """Build Shapely polygon and rotate about centroid."""
    poly = Polygon(polygon_coords)
    if angle_deg == 0.0:
        return poly
    return rotate(poly, angle_deg, origin="centroid", use_radians=False)


def place_piece(
    candidate: Polygon,
    placed: List[Polygon],
    fabric_width: float,
    fabric_length: float,
    gap_cm: float,
) -> Optional[Tuple[float, float]]:
    """
    Find the BL-valid (x, y) translation for candidate polygon.
    Returns (dx, dy) to translate candidate to that position, or None if no fit.
    """
    # Buffer placed pieces by half the gap to enforce spacing
    buffered_placed = [p.buffer(gap_cm / 2) for p in placed]

    min_x, min_y, max_x, max_y = candidate.bounds
    piece_w = max_x - min_x
    piece_h = max_y - min_y

    # Candidate anchor positions: sweep in Y first, then X
    best_pos = None
    best_y = float("inf")

    # Generate candidate Y positions from 0 up to a generous bound
    y_candidates = _collect_y_candidates(placed, piece_h, fabric_length)
    x_candidates = _collect_x_candidates(placed, piece_w, fabric_width)

    for y in sorted(y_candidates):
        for x in sorted(x_candidates):
            dx = x - min_x
            dy = y - min_y
            moved = translate(candidate, dx, dy)

            bounds = moved.bounds
            if bounds[2] > fabric_width or bounds[0] < 0:
                continue

            if any(moved.intersects(bp) for bp in buffered_placed):
                continue

            if best_pos is None or y < best_y or (y == best_y and x < best_pos[0]):
                best_y = y
                best_pos = (dx, dy)
                break   # Found best X for this Y row, move to next Y

        if best_pos is not None and best_y == y:
            # We already have the lowest-Y valid position
            break

    return best_pos


def _collect_y_candidates(placed: List[Polygon], piece_h: float, max_y: float) -> List[float]:
    """Collect candidate Y starting positions: 0 + top edges of all placed pieces."""
    candidates = {0.0}
    for p in placed:
        candidates.add(p.bounds[3])   # maxy of placed piece
    # Add fine grid as fallback
    y = 0.0
    while y < max_y:
        candidates.add(y)
        y += CANDIDATE_STEP * 5
    return [c for c in candidates if c + piece_h <= max_y + 1e-6]


def _collect_x_candidates(placed: List[Polygon], piece_w: float, fabric_width: float) -> List[float]:
    """Collect candidate X starting positions: 0 + right edges of all placed pieces."""
    candidates = {0.0}
    for p in placed:
        candidates.add(p.bounds[2])   # maxx of placed piece
    x = 0.0
    while x < fabric_width:
        candidates.add(x)
        x += CANDIDATE_STEP * 5
    return [c for c in candidates if c + piece_w <= fabric_width + 1e-6]


def compute_marker_length(placed: List[Polygon]) -> float:
    """Return the Y extent of all placed pieces (= required fabric length)."""
    if not placed:
        return 0.0
    return max(p.bounds[3] for p in placed)


def compute_efficiency(placed: List[Polygon], usable_width: float, marker_length: float) -> float:
    """Utilization % = sum of piece areas / (width × length)."""
    if marker_length <= 0 or usable_width <= 0:
        return 0.0
    total_area = sum(p.area for p in placed)
    return (total_area / (usable_width * marker_length)) * 100.0
