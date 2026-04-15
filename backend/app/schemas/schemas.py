from datetime import datetime
from typing import Optional, List, Any
from pydantic import BaseModel, Field


# ── Project ─────────────────────────────────────────────────────────────────

class ProjectCreate(BaseModel):
    name: str
    description_en: str = ""
    description_zh: str = ""


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description_en: Optional[str] = None
    description_zh: Optional[str] = None


class ProjectOut(BaseModel):
    id: int
    name: str
    description_en: str
    description_zh: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ── Fabric ───────────────────────────────────────────────────────────────────

class FabricCreate(BaseModel):
    project_id: int
    name: str = "Fabric A"
    total_width_cm: float = Field(gt=0)
    usable_width_cm: float = Field(gt=0)
    fabric_type: str = "two_way"   # one_way | two_way | mirrored
    repeat_h_cm: float = 0.0
    repeat_v_cm: float = 0.0
    shrinkage_pct: float = Field(default=0.0, ge=0, le=100)
    gap_mm: float = Field(default=3.0, ge=0)


class FabricUpdate(BaseModel):
    name: Optional[str] = None
    total_width_cm: Optional[float] = None
    usable_width_cm: Optional[float] = None
    fabric_type: Optional[str] = None
    repeat_h_cm: Optional[float] = None
    repeat_v_cm: Optional[float] = None
    shrinkage_pct: Optional[float] = None
    gap_mm: Optional[float] = None


class FabricOut(BaseModel):
    id: int
    project_id: int
    name: str
    total_width_cm: float
    usable_width_cm: float
    fabric_type: str
    repeat_h_cm: float
    repeat_v_cm: float
    shrinkage_pct: float
    gap_mm: float
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Pattern ──────────────────────────────────────────────────────────────────

class PatternCreate(BaseModel):
    project_id: int
    name_en: str
    name_zh: str = ""
    polygon_json: List[List[float]]   # [[x,y], ...] in cm
    grain_angle_deg: float = 0.0
    rotation_allowed: str = "half"    # none | half | quarter | any
    mirror_allowed: bool = False
    qty_per_unit: int = Field(default=1, ge=1)
    color: str = "#4A90D9"


class PatternUpdate(BaseModel):
    name_en: Optional[str] = None
    name_zh: Optional[str] = None
    polygon_json: Optional[List[List[float]]] = None
    grain_angle_deg: Optional[float] = None
    rotation_allowed: Optional[str] = None
    mirror_allowed: Optional[bool] = None
    qty_per_unit: Optional[int] = None
    color: Optional[str] = None


class PatternOut(BaseModel):
    id: int
    project_id: int
    name_en: str
    name_zh: str
    polygon_json: List[List[float]]
    area_cm2: float
    grain_angle_deg: float
    rotation_allowed: str
    mirror_allowed: bool
    qty_per_unit: int
    color: str
    created_at: datetime

    model_config = {"from_attributes": True}


# ── Order ────────────────────────────────────────────────────────────────────

class OrderPatternItem(BaseModel):
    pattern_id: int
    qty_override: Optional[int] = None


class OrderCreate(BaseModel):
    project_id: int
    fabric_id: int
    name: str
    batch_size: int = Field(default=1, ge=1)
    roll_length_cap_m: Optional[float] = None
    patterns: List[OrderPatternItem] = []


class OrderUpdate(BaseModel):
    name: Optional[str] = None
    fabric_id: Optional[int] = None
    batch_size: Optional[int] = None
    roll_length_cap_m: Optional[float] = None
    patterns: Optional[List[OrderPatternItem]] = None


class OrderPatternOut(BaseModel):
    id: int
    pattern_id: int
    qty_override: Optional[int]
    pattern: PatternOut

    model_config = {"from_attributes": True}


class OrderOut(BaseModel):
    id: int
    project_id: int
    fabric_id: Optional[int]
    name: str
    batch_size: int
    roll_length_cap_m: Optional[float]
    created_at: datetime
    order_patterns: List[OrderPatternOut] = []

    model_config = {"from_attributes": True}


# ── Nesting ──────────────────────────────────────────────────────────────────

class NestRequest(BaseModel):
    order_id: int
    use_annealing: bool = True
    max_iterations: int = 500


class PlacementOut(BaseModel):
    piece_id: int       # pattern id
    instance: int       # instance index (0-based per pattern)
    x: float
    y: float
    rotation: float
    name_en: str
    name_zh: str
    polygon_json: List[List[float]]
    color: str


class NestResult(BaseModel):
    run_id: int
    order_id: int
    placements: List[PlacementOut]
    total_length_cm: float
    efficiency_pct: float
    total_material_m: float
    usable_width_cm: float
    filling_suggestions: List[str] = []


# ── MarkerRun ────────────────────────────────────────────────────────────────

class MarkerRunOut(BaseModel):
    id: int
    order_id: int
    placements_json: Any
    total_length_cm: float
    efficiency_pct: float
    total_material_m: float
    created_at: datetime

    model_config = {"from_attributes": True}
