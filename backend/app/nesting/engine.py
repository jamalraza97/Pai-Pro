"""
Main nesting engine: orchestrates NFP + BL placement + SA optimization.
"""
import math
from typing import List, Tuple, Dict, Any
from shapely.affinity import translate, rotate
from shapely.geometry import Polygon

from .bottomleft import rotate_piece, place_piece, compute_marker_length, compute_efficiency
from .nfp import get_allowed_rotations
from .annealing import simulated_annealing


def _build_piece_instances(patterns: List[Dict], batch_size: int) -> List[Dict]:
    """Expand each pattern into N×qty instances to place."""
    instances = []
    for pat in patterns:
        qty_per_unit = pat.get("qty_per_unit", 1)
        total = batch_size * qty_per_unit
        for i in range(total):
            instances.append({
                "piece_id": pat["id"],
                "instance": i,
                "polygon": pat["polygon_json"],
                "rotation_allowed": pat.get("rotation_allowed", "half"),
                "name_en": pat.get("name_en", ""),
                "name_zh": pat.get("name_zh", ""),
                "color": pat.get("color", "#4A90D9"),
                "area": pat.get("area_cm2", 0.0),
            })
    # Sort by area descending (largest pieces first)
    instances.sort(key=lambda p: p["area"], reverse=True)
    return instances


def _eval_placement(
    ordered_pieces: List[Dict],
    fabric_width: float,
    gap_cm: float,
    fabric_length_budget: float = 99999.0,
) -> Tuple[float, List[Dict]]:
    """
    Place all pieces using the BL heuristic and return (efficiency%, placements).
    """
    placed_polygons: List[Polygon] = []
    placements: List[Dict] = []

    for piece in ordered_pieces:
        rotations = get_allowed_rotations(piece["rotation_allowed"])
        best_result = None
        best_y = float("inf")

        for rot in rotations:
            candidate = rotate_piece(piece["polygon"], rot)
            pos = place_piece(candidate, placed_polygons, fabric_width, fabric_length_budget, gap_cm)
            if pos is None:
                continue
            dx, dy = pos
            moved = translate(candidate, dx, dy)
            top_y = moved.bounds[3]
            if top_y < best_y:
                best_y = top_y
                best_result = (moved, dx, dy, rot, candidate)

        if best_result is None:
            # Can't place this piece — skip (extend length to fit)
            candidate = rotate_piece(piece["polygon"], 0.0)
            last_y = compute_marker_length(placed_polygons)
            min_x, min_y = candidate.bounds[0], candidate.bounds[1]
            dx = 0 - min_x
            dy = last_y - min_y
            moved = translate(candidate, dx, dy)
            best_result = (moved, dx, dy, 0.0, candidate)

        moved_poly, dx, dy, rot_used, orig = best_result
        placed_polygons.append(moved_poly)

        # Store the translated polygon coords for the frontend
        placed_coords = list(moved_poly.exterior.coords)[:-1]

        placements.append({
            "piece_id": piece["piece_id"],
            "instance": piece["instance"],
            "x": round(dx, 4),
            "y": round(dy, 4),
            "rotation": rot_used,
            "name_en": piece["name_en"],
            "name_zh": piece["name_zh"],
            "polygon_json": [[round(c[0], 4), round(c[1], 4)] for c in placed_coords],
            "color": piece["color"],
        })

    marker_length = compute_marker_length(placed_polygons)
    eff = compute_efficiency(placed_polygons, fabric_width, marker_length)
    return eff, placements


def run_nesting(
    patterns: List[Dict],
    fabric: Dict,
    batch_size: int,
    use_annealing: bool = True,
    max_iterations: int = 500,
) -> Dict[str, Any]:
    """
    Full nesting pipeline.

    Returns dict with placements, total_length_cm, efficiency_pct, total_material_m.
    """
    usable_width = fabric["usable_width_cm"]
    gap_cm = fabric["gap_mm"] / 10.0
    shrinkage = fabric["shrinkage_pct"] / 100.0

    pieces = _build_piece_instances(patterns, batch_size)

    if not pieces:
        return {
            "placements": [],
            "total_length_cm": 0.0,
            "efficiency_pct": 0.0,
            "total_material_m": 0.0,
        }

    # Enforce fabric-type rotation constraints
    fabric_type = fabric.get("fabric_type", "two_way")
    if fabric_type == "one_way":
        for p in pieces:
            p["rotation_allowed"] = "none"
    elif fabric_type == "mirrored":
        pass  # already respects per-pattern rotation

    def eval_fn(ordered):
        return _eval_placement(ordered, usable_width, gap_cm)

    if use_annealing and len(pieces) > 1:
        _, best_eff, best_placements = simulated_annealing(
            pieces, eval_fn, max_iterations=max_iterations
        )
    else:
        best_eff, best_placements = eval_fn(pieces)

    # Recalculate final marker length from placements
    if best_placements:
        marker_length = max(
            max(coord[1] for coord in p["polygon_json"])
            for p in best_placements
        )
    else:
        marker_length = 0.0

    total_material_m = (marker_length * (1 + shrinkage)) / 100.0

    # Filling suggestions
    suggestions = []
    if best_eff < 75.0:
        suggestions.append(
            "Efficiency below 75%. Consider adding smaller pieces (pockets, tabs, labels) to fill gaps."
        )
        suggestions.append(
            "效率低于75%。建议添加小片（口袋、标签等）以填充空白区域。"
        )

    return {
        "placements": best_placements,
        "total_length_cm": round(marker_length, 2),
        "efficiency_pct": round(best_eff, 2),
        "total_material_m": round(total_material_m, 3),
        "filling_suggestions": suggestions,
    }
