"""
No-Fit Polygon (NFP) computation using Shapely.
The NFP of two polygons A and B is the set of translations of B
such that B touches but does not overlap A.
We approximate it via Minkowski sum of A with the reflection of B.
"""
import math
from typing import List, Tuple
import numpy as np
from shapely.geometry import Polygon, MultiPolygon
from shapely.affinity import rotate, translate


def _rotate_polygon(poly: Polygon, angle_deg: float) -> Polygon:
    """Rotate polygon around its centroid."""
    return rotate(poly, angle_deg, origin="centroid", use_radians=False)


def _reflect_polygon(poly: Polygon) -> Polygon:
    """Reflect polygon through origin (negate all coords)."""
    coords = [(-x, -y) for x, y in poly.exterior.coords]
    holes = [[(-x, -y) for x, y in ring.coords] for ring in poly.interiors]
    return Polygon(coords, holes)


def minkowski_sum(poly_a: Polygon, poly_b: Polygon) -> Polygon:
    """
    Approximate Minkowski sum using convex decomposition.
    For the purposes of NFP: nfp(A,B) = Minkowski(A, reflect(B)).
    """
    reflected_b = _reflect_polygon(poly_b)

    # Use convex hull approximation for speed
    hull_a = poly_a.convex_hull
    hull_b = reflected_b.convex_hull

    coords_a = list(hull_a.exterior.coords)[:-1]
    coords_b = list(hull_b.exterior.coords)[:-1]

    # Minkowski sum of two convex polygons via rotating calipers
    n = len(coords_a)
    m = len(coords_b)

    # Find bottom-most points
    i = min(range(n), key=lambda k: (coords_a[k][1], coords_a[k][0]))
    j = min(range(m), key=lambda k: (coords_b[k][1], coords_b[k][0]))

    result = []
    ia, ib = 0, 0

    while ia < n or ib < m:
        ax, ay = coords_a[(i + ia) % n]
        bx, by = coords_b[(j + ib) % m]
        result.append((ax + bx, ay + by))

        next_a = coords_a[(i + ia + 1) % n]
        next_b = coords_b[(j + ib + 1) % m]
        ea = (next_a[0] - ax, next_a[1] - ay)
        eb = (next_b[0] - bx, next_b[1] - by)

        cross = ea[0] * eb[1] - ea[1] * eb[0]

        if cross > 0:
            ia += 1
        elif cross < 0:
            ib += 1
        else:
            ia += 1
            ib += 1

        if ia >= n and ib >= m:
            break

    if len(result) < 3:
        return poly_a.buffer(0)

    try:
        return Polygon(result).buffer(0)
    except Exception:
        return poly_a.convex_hull


def compute_nfp(poly_a: Polygon, poly_b: Polygon) -> Polygon:
    """
    Compute the NFP of poly_a relative to poly_b.
    Returns the polygon of valid reference-point positions for poly_b
    such that it does not overlap poly_a.
    """
    try:
        nfp = minkowski_sum(poly_a, poly_b)
        # Translate NFP so the reference point of B is at B's min vertex
        b_ref = poly_b.exterior.coords[0]
        return translate(nfp, -b_ref[0], -b_ref[1])
    except Exception:
        # Fallback: simple bounding box NFP
        minx_a, miny_a, maxx_a, maxy_a = poly_a.bounds
        minx_b, miny_b, maxx_b, maxy_b = poly_b.bounds
        w_b = maxx_b - minx_b
        h_b = maxy_b - miny_b
        return Polygon([
            (minx_a - w_b, miny_a - h_b),
            (maxx_a, miny_a - h_b),
            (maxx_a, maxy_a),
            (minx_a - w_b, maxy_a),
        ])


def get_allowed_rotations(rotation_allowed: str) -> List[float]:
    """Return list of allowed rotation angles in degrees."""
    mapping = {
        "none":    [0.0],
        "half":    [0.0, 180.0],
        "quarter": [0.0, 90.0, 180.0, 270.0],
        "any":     [0.0, 45.0, 90.0, 135.0, 180.0, 225.0, 270.0, 315.0],
    }
    return mapping.get(rotation_allowed, [0.0])
