export interface Project {
  id: number;
  name: string;
  description_en: string;
  description_zh: string;
  created_at: string;
  updated_at: string;
}

export interface Fabric {
  id: number;
  project_id: number;
  name: string;
  total_width_cm: number;
  usable_width_cm: number;
  fabric_type: "one_way" | "two_way" | "mirrored";
  repeat_h_cm: number;
  repeat_v_cm: number;
  shrinkage_pct: number;
  gap_mm: number;
  created_at: string;
}

export interface Pattern {
  id: number;
  project_id: number;
  name_en: string;
  name_zh: string;
  polygon_json: [number, number][];
  area_cm2: number;
  grain_angle_deg: number;
  rotation_allowed: "none" | "half" | "quarter" | "any";
  mirror_allowed: boolean;
  qty_per_unit: number;
  color: string;
  created_at: string;
}

export interface OrderPatternItem {
  pattern_id: number;
  qty_override?: number;
}

export interface OrderPatternOut {
  id: number;
  pattern_id: number;
  qty_override?: number;
  pattern: Pattern;
}

export interface Order {
  id: number;
  project_id: number;
  fabric_id?: number;
  name: string;
  batch_size: number;
  roll_length_cap_m?: number;
  created_at: string;
  order_patterns: OrderPatternOut[];
}

export interface Placement {
  piece_id: number;
  instance: number;
  x: number;
  y: number;
  rotation: number;
  name_en: string;
  name_zh: string;
  polygon_json: [number, number][];
  color: string;
}

export interface NestResult {
  run_id: number;
  order_id: number;
  placements: Placement[];
  total_length_cm: number;
  efficiency_pct: number;
  total_material_m: number;
  usable_width_cm: number;
  filling_suggestions: string[];
}

export interface MarkerRun {
  id: number;
  order_id: number;
  placements_json: Placement[];
  total_length_cm: number;
  efficiency_pct: number;
  total_material_m: number;
  created_at: string;
}
