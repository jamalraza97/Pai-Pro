"""
Simulated Annealing optimizer for piece placement order.
Improves efficiency by randomly re-ordering pieces and accepting
worse solutions probabilistically to escape local optima.
"""
import math
import random
from typing import List, Callable, Tuple


def simulated_annealing(
    pieces: List[dict],
    eval_fn: Callable[[List[dict]], Tuple[float, List]],
    max_iterations: int = 500,
    initial_temp: float = 100.0,
    cooling_rate: float = 0.97,
    seed: int = 42,
) -> Tuple[List[dict], float, List]:
    """
    Optimize piece order using simulated annealing.

    Args:
        pieces:         list of piece dicts with polygon/rotation info
        eval_fn:        function(ordered_pieces) → (efficiency%, placements)
        max_iterations: SA iteration budget
        initial_temp:   starting temperature
        cooling_rate:   geometric cooling factor per iteration
        seed:           random seed for reproducibility

    Returns:
        (best_order, best_efficiency, best_placements)
    """
    rng = random.Random(seed)

    current_order = list(pieces)
    current_eff, current_placements = eval_fn(current_order)

    best_order = list(current_order)
    best_eff = current_eff
    best_placements = current_placements

    temp = initial_temp

    for iteration in range(max_iterations):
        # Generate neighbour: swap two random pieces
        i, j = rng.sample(range(len(current_order)), 2)
        neighbour = list(current_order)
        neighbour[i], neighbour[j] = neighbour[j], neighbour[i]

        new_eff, new_placements = eval_fn(neighbour)
        delta = new_eff - current_eff

        # Accept if better, or probabilistically if worse
        if delta > 0 or (temp > 0 and rng.random() < math.exp(delta / temp)):
            current_order = neighbour
            current_eff = new_eff
            current_placements = new_placements

            if current_eff > best_eff:
                best_eff = current_eff
                best_order = list(current_order)
                best_placements = current_placements

        temp *= cooling_rate

        # Early exit if near-perfect
        if best_eff >= 95.0:
            break

    return best_order, best_eff, best_placements
