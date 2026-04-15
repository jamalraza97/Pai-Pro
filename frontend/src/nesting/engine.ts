/**
 * Client-side nesting engine — TypeScript port of the Python BL + SA algorithm.
 *
 * No external dependencies.  Runs entirely in the browser.
 *
 * Pipeline:
 *   1. Build piece instances from patterns × batch_size
 *   2. Sort largest-area first
 *   3. Evaluate placement order with Bottom-Left heuristic
 *   4. (Optional) improve with Simulated Annealing
 */

// ─── Types ─────────────────────────────────────────────────────────────────────

type Point = [number, number];
type Poly  = Point[];

export interface NestInput {
  patterns: Array<{
    id: number;
    polygon_json: Poly;
    qty_per_unit: number;
    rotation_allowed: "none" | "half" | "quarter" | "any";
    name_en: string;
    name_zh: string;
    color: string;
    area_cm2: number;
  }>;
  fabric: {
    usable_width_cm: number;
    gap_mm: number;
    shrinkage_pct: number;
    fabric_type: "one_way" | "two_way" | "mirrored";
  };
  batch_size: number;
  use_annealing?: boolean;
  max_iterations?: number;
}

export interface NestPlacement {
  piece_id: number;
  instance: number;
  x: number;
  y: number;
  rotation: number;
  name_en: string;
  name_zh: string;
  polygon_json: Poly;
  color: string;
}

export interface NestOutput {
  placements:         NestPlacement[];
  total_length_cm:    number;
  efficiency_pct:     number;
  total_material_m:   number;
  filling_suggestions: string[];
}

// ─── Geometry helpers ──────────────────────────────────────────────────────────

function polyArea(poly: Poly): number {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const j = (i + 1) % poly.length;
    a += poly[i][0] * poly[j][1] - poly[j][0] * poly[i][1];
  }
  return Math.abs(a) / 2;
}

function polyCentroid(poly: Poly): Point {
  const area = polyArea(poly);
  if (area < 1e-10) return [...poly[0]] as Point;
  let cx = 0, cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const j = (i + 1) % poly.length;
    const f = poly[i][0] * poly[j][1] - poly[j][0] * poly[i][1];
    cx += (poly[i][0] + poly[j][0]) * f;
    cy += (poly[i][1] + poly[j][1]) * f;
  }
  return [cx / (6 * area), cy / (6 * area)];
}

function translatePoly(poly: Poly, dx: number, dy: number): Poly {
  return poly.map(([x, y]) => [x + dx, y + dy] as Point);
}

function rotatePoly(poly: Poly, deg: number): Poly {
  if (deg === 0) return poly.map((p) => [...p] as Point);
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const [cx, cy] = polyCentroid(poly);
  return poly.map(([x, y]) => {
    const dx = x - cx, dy = y - cy;
    return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos] as Point;
  });
}

interface Bounds { minX: number; minY: number; maxX: number; maxY: number; }

function getBounds(poly: Poly): Bounds {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of poly) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}

// ─── SAT (Separating Axis Theorem) overlap with gap ───────────────────────────
// Accurate for convex polygons; approximation for concave — fine for bag patterns.

function getEdgeNormals(poly: Poly): Point[] {
  const normals: Point[] = [];
  for (let i = 0; i < poly.length; i++) {
    const j = (i + 1) % poly.length;
    const dx = poly[j][0] - poly[i][0];
    const dy = poly[j][1] - poly[i][1];
    const len = Math.hypot(dx, dy);
    if (len > 1e-10) normals.push([-dy / len, dx / len]);
  }
  return normals;
}

function projectOnAxis(poly: Poly, axis: Point): { min: number; max: number } {
  let min = Infinity, max = -Infinity;
  for (const [x, y] of poly) {
    const p = x * axis[0] + y * axis[1];
    if (p < min) min = p;
    if (p > max) max = p;
  }
  return { min, max };
}

function polysOverlap(a: Poly, b: Poly, gap: number): boolean {
  // Fast AABB rejection
  const ba = getBounds(a), bb = getBounds(b);
  if (ba.maxX + gap <= bb.minX || bb.maxX + gap <= ba.minX ||
      ba.maxY + gap <= bb.minY || bb.maxY + gap <= ba.minY) return false;

  // SAT on each polygon's edge normals
  for (const n of [...getEdgeNormals(a), ...getEdgeNormals(b)]) {
    const pa = projectOnAxis(a, n);
    const pb = projectOnAxis(b, n);
    if (pa.max + gap <= pb.min || pb.max + gap <= pa.min) return false;
  }
  return true;
}

// ─── Allowed rotation angles ───────────────────────────────────────────────────

const ROTATION_MAP: Record<string, number[]> = {
  none:    [0],
  half:    [0, 180],
  quarter: [0, 90, 180, 270],
  any:     [0, 45, 90, 135, 180, 225, 270, 315],
};

function getAllowedRotations(r: string): number[] {
  return ROTATION_MAP[r] ?? [0];
}

// ─── Bottom-Left heuristic ─────────────────────────────────────────────────────

const STEP = 2.5; // cm grid step for candidate positions

function yAndXCandidates(
  placed: Poly[],
  pieceW: number,
  pieceH: number,
  fabricWidth: number,
): { ys: number[]; xs: number[] } {
  const ySet = new Set<number>([0]);
  const xSet = new Set<number>([0]);
  for (const p of placed) {
    const b = getBounds(p);
    ySet.add(b.maxY);
    xSet.add(b.maxX);
  }
  for (let v = 0; v < 9999; v += STEP) { ySet.add(v); if (v < fabricWidth) xSet.add(v); }
  const ys = [...ySet].filter((y) => y + pieceH <= 99999 + 1e-6).sort((a, b) => a - b);
  const xs = [...xSet].filter((x) => x + pieceW <= fabricWidth + 1e-6).sort((a, b) => a - b);
  return { ys, xs };
}

function placePiece(
  candidate: Poly,
  placed: Poly[],
  fabricWidth: number,
  gap: number,
): [number, number] | null {
  const { minX, minY, maxX, maxY } = getBounds(candidate);
  const pw = maxX - minX, ph = maxY - minY;
  const { ys, xs } = yAndXCandidates(placed, pw, ph, fabricWidth);

  for (const y of ys) {
    for (const x of xs) {
      const dx = x - minX, dy = y - minY;
      const moved = translatePoly(candidate, dx, dy);
      const b = getBounds(moved);
      if (b.maxX > fabricWidth + 1e-6 || b.minX < -1e-6) continue;
      if (placed.every((p) => !polysOverlap(moved, p, gap))) return [dx, dy];
    }
  }
  return null;
}

// ─── Evaluate a placement order ────────────────────────────────────────────────

interface PieceRecord {
  piece_id: number;
  instance: number;
  polygon: Poly;
  rotation_allowed: string;
  name_en: string;
  name_zh: string;
  color: string;
  area: number;
}

function evalPlacement(
  pieces: PieceRecord[],
  fabricWidth: number,
  gap: number,
): [number, NestPlacement[]] {
  const placed: Poly[] = [];
  const placements: NestPlacement[] = [];

  for (const piece of pieces) {
    const rotations = getAllowedRotations(piece.rotation_allowed);
    let best: [Poly, number, number, number] | null = null;
    let bestTopY = Infinity;

    for (const rot of rotations) {
      const candidate = rotatePoly(piece.polygon, rot);
      const pos = placePiece(candidate, placed, fabricWidth, gap);
      if (!pos) continue;
      const [dx, dy] = pos;
      const moved = translatePoly(candidate, dx, dy);
      const topY = getBounds(moved).maxY;
      if (topY < bestTopY) { bestTopY = topY; best = [moved, dx, dy, rot]; }
    }

    if (!best) {
      // Fallback: stack below existing pieces
      const candidate = rotatePoly(piece.polygon, 0);
      const lastY = placed.length ? Math.max(...placed.map((p) => getBounds(p).maxY)) : 0;
      const { minX, minY } = getBounds(candidate);
      const dx = -minX, dy = lastY - minY;
      best = [translatePoly(candidate, dx, dy), dx, dy, 0];
    }

    const [moved, dx, dy, rot] = best;
    placed.push(moved);
    placements.push({
      piece_id:    piece.piece_id,
      instance:    piece.instance,
      x:           round4(dx),
      y:           round4(dy),
      rotation:    rot,
      name_en:     piece.name_en,
      name_zh:     piece.name_zh,
      polygon_json: moved.map(([x, y]) => [round4(x), round4(y)] as Point),
      color:       piece.color,
    });
  }

  const markerLen = placed.length ? Math.max(...placed.map((p) => getBounds(p).maxY)) : 0;
  const totalArea = placed.reduce((s, p) => s + polyArea(p), 0);
  const eff = markerLen > 0 && fabricWidth > 0
    ? (totalArea / (fabricWidth * markerLen)) * 100
    : 0;

  return [eff, placements];
}

function round4(n: number) { return Math.round(n * 10000) / 10000; }

// ─── Deterministic PRNG (mulberry32) ──────────────────────────────────────────

function makePrng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── Simulated Annealing ───────────────────────────────────────────────────────

function simulatedAnnealing(
  pieces: PieceRecord[],
  evalFn: (order: PieceRecord[]) => [number, NestPlacement[]],
  maxIter: number,
): [number, NestPlacement[]] {
  const rng = makePrng(42);
  let current = [...pieces];
  let [curEff, curPlacements] = evalFn(current);
  let bestEff = curEff, bestPlacements = curPlacements;
  let temp = 100.0;

  for (let iter = 0; iter < maxIter; iter++) {
    const n = current.length;
    const i = Math.floor(rng() * n);
    let j  = Math.floor(rng() * (n - 1));
    if (j >= i) j++;

    const neighbor = [...current];
    [neighbor[i], neighbor[j]] = [neighbor[j], neighbor[i]];

    const [newEff, newPlacements] = evalFn(neighbor);
    const delta = newEff - curEff;

    if (delta > 0 || rng() < Math.exp(delta / Math.max(temp, 1e-10))) {
      current = neighbor; curEff = newEff; curPlacements = newPlacements;
      if (curEff > bestEff) { bestEff = curEff; bestPlacements = curPlacements; }
    }
    temp *= 0.97;
    if (bestEff >= 95) break;
  }
  return [bestEff, bestPlacements];
}

// ─── Public API ────────────────────────────────────────────────────────────────

export function runNesting(input: NestInput): NestOutput {
  const { patterns, fabric, batch_size, use_annealing = true, max_iterations = 500 } = input;
  const { usable_width_cm, gap_mm, shrinkage_pct, fabric_type } = fabric;
  const gap = gap_mm / 10;

  // Build piece instances
  const pieces: PieceRecord[] = [];
  for (const pat of patterns) {
    const total = batch_size * pat.qty_per_unit;
    for (let i = 0; i < total; i++) {
      pieces.push({
        piece_id:         pat.id,
        instance:         i,
        polygon:          pat.polygon_json,
        rotation_allowed: fabric_type === "one_way" ? "none" : pat.rotation_allowed,
        name_en:          pat.name_en,
        name_zh:          pat.name_zh,
        color:            pat.color,
        area:             pat.area_cm2,
      });
    }
  }

  pieces.sort((a, b) => b.area - a.area);

  if (!pieces.length) {
    return { placements: [], total_length_cm: 0, efficiency_pct: 0, total_material_m: 0, filling_suggestions: [] };
  }

  const evalFn = (order: PieceRecord[]) => evalPlacement(order, usable_width_cm, gap);

  const [bestEff, bestPlacements] =
    use_annealing && pieces.length > 1
      ? simulatedAnnealing(pieces, evalFn, max_iterations)
      : evalFn(pieces);

  const markerLength = bestPlacements.length
    ? Math.max(...bestPlacements.flatMap((p) => p.polygon_json.map(([, y]) => y)))
    : 0;

  const totalMaterial = (markerLength * (1 + shrinkage_pct / 100)) / 100;

  const suggestions: string[] = [];
  if (bestEff < 75) {
    suggestions.push("Efficiency below 75%. Consider adding smaller pieces (pockets, tabs) to fill gaps.");
    suggestions.push("效率低于75%。建议添加小片（口袋、标签等）以填充空白区域。");
  }

  return {
    placements:          bestPlacements,
    total_length_cm:     round4(markerLength),
    efficiency_pct:      Math.round(bestEff * 100) / 100,
    total_material_m:    Math.round(totalMaterial * 1000) / 1000,
    filling_suggestions: suggestions,
  };
}
