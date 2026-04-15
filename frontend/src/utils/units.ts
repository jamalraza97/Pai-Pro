/**
 * Unit system for the Smart Marker app.
 *
 * The backend always stores values in:
 *   - widths / distances : cm
 *   - gap                : mm
 *   - lengths / totals   : m
 *   - area               : cm²
 *
 * Two display systems are supported:
 *   "metric"   → widths in cm,  lengths in m
 *   "imperial" → widths in in,  lengths in yd
 */

export type UnitSystem = "metric" | "imperial";

// ─── conversion factors ────────────────────────────────────────────────────────
const CM_PER_INCH = 2.54;
const M_PER_YARD  = 0.9144;

// ─── width / distance (stored in cm) ──────────────────────────────────────────
export function cmToDisplay(val_cm: number, sys: UnitSystem): number {
  return sys === "imperial" ? val_cm / CM_PER_INCH : val_cm;
}

export function displayToCm(val: number, sys: UnitSystem): number {
  return sys === "imperial" ? val * CM_PER_INCH : val;
}

// ─── length / consumption (stored in m) ───────────────────────────────────────
export function mToDisplayLength(val_m: number, sys: UnitSystem): number {
  return sys === "imperial" ? val_m / M_PER_YARD : val_m;
}

export function displayLengthToM(val: number, sys: UnitSystem): number {
  return sys === "imperial" ? val * M_PER_YARD : val;
}

// ─── area (stored in cm²) ─────────────────────────────────────────────────────
export function cm2ToDisplay(val_cm2: number, sys: UnitSystem): number {
  if (sys === "imperial") {
    // 1 in² = 6.4516 cm²
    return val_cm2 / (CM_PER_INCH * CM_PER_INCH);
  }
  return val_cm2;
}

// ─── labels ────────────────────────────────────────────────────────────────────
export function widthLabel(sys: UnitSystem): string {
  return sys === "imperial" ? "in" : "cm";
}

export function lengthLabel(sys: UnitSystem): string {
  return sys === "imperial" ? "yd" : "m";
}

export function areaLabel(sys: UnitSystem): string {
  return sys === "imperial" ? "in²" : "cm²";
}

// ─── formatting helpers ─────────────────────────────────────────────────────────
export function fmtWidth(val_cm: number, sys: UnitSystem, decimals = 1): string {
  return `${cmToDisplay(val_cm, sys).toFixed(decimals)} ${widthLabel(sys)}`;
}

export function fmtLength(val_m: number, sys: UnitSystem, decimals = 2): string {
  return `${mToDisplayLength(val_m, sys).toFixed(decimals)} ${lengthLabel(sys)}`;
}

export function fmtArea(val_cm2: number, sys: UnitSystem, decimals = 1): string {
  return `${cm2ToDisplay(val_cm2, sys).toFixed(decimals)} ${areaLabel(sys)}`;
}

// ─── ruler grid step (in cm, for the canvas) ──────────────────────────────────
// Returns major / minor step in cm and the display label increment.
export function rulerSteps(sys: UnitSystem): {
  minorCm: number;
  majorCm: number;
  labelStepDisplay: number;
} {
  if (sys === "imperial") {
    // minor every 1 inch (2.54 cm), major every 6 inches (15.24 cm)
    return { minorCm: CM_PER_INCH, majorCm: CM_PER_INCH * 6, labelStepDisplay: 6 };
  }
  // minor every 10 cm, major every 50 cm
  return { minorCm: 10, majorCm: 50, labelStepDisplay: 50 };
}
