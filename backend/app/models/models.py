from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, Boolean, ForeignKey, DateTime, JSON, Text, Enum
from sqlalchemy.orm import relationship
import enum

from app.database import Base


class FabricType(str, enum.Enum):
    one_way = "one_way"
    two_way = "two_way"
    mirrored = "mirrored"


class RotationAllowed(str, enum.Enum):
    none = "none"
    half = "half"        # 180°
    quarter = "quarter"  # 90° steps
    any = "any"


class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    description_en = Column(Text, default="")
    description_zh = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    fabrics = relationship("Fabric", back_populates="project", cascade="all, delete-orphan")
    patterns = relationship("Pattern", back_populates="project", cascade="all, delete-orphan")
    orders = relationship("Order", back_populates="project", cascade="all, delete-orphan")


class Fabric(Base):
    __tablename__ = "fabrics"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    name = Column(String(255), nullable=False, default="Fabric A")
    total_width_cm = Column(Float, nullable=False)
    usable_width_cm = Column(Float, nullable=False)
    fabric_type = Column(String(20), nullable=False, default="two_way")
    repeat_h_cm = Column(Float, default=0.0)
    repeat_v_cm = Column(Float, default=0.0)
    shrinkage_pct = Column(Float, default=0.0)
    gap_mm = Column(Float, default=3.0)
    created_at = Column(DateTime, default=datetime.utcnow)

    project = relationship("Project", back_populates="fabrics")


class Pattern(Base):
    __tablename__ = "patterns"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    name_en = Column(String(255), nullable=False)
    name_zh = Column(String(255), nullable=False, default="")
    polygon_json = Column(JSON, nullable=False)   # [[x,y], ...] in cm
    area_cm2 = Column(Float, default=0.0)
    grain_angle_deg = Column(Float, default=0.0)
    rotation_allowed = Column(String(20), default="half")
    mirror_allowed = Column(Boolean, default=False)
    qty_per_unit = Column(Integer, default=1)
    color = Column(String(7), default="#4A90D9")  # hex color for canvas
    created_at = Column(DateTime, default=datetime.utcnow)

    project = relationship("Project", back_populates="patterns")
    order_patterns = relationship("OrderPattern", back_populates="pattern")


class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    fabric_id = Column(Integer, ForeignKey("fabrics.id"), nullable=True)
    name = Column(String(255), nullable=False)
    batch_size = Column(Integer, nullable=False, default=1)
    roll_length_cap_m = Column(Float, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    project = relationship("Project", back_populates="orders")
    fabric = relationship("Fabric")
    order_patterns = relationship("OrderPattern", back_populates="order", cascade="all, delete-orphan")
    marker_runs = relationship("MarkerRun", back_populates="order", cascade="all, delete-orphan")


class OrderPattern(Base):
    __tablename__ = "order_patterns"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    pattern_id = Column(Integer, ForeignKey("patterns.id"), nullable=False)
    qty_override = Column(Integer, nullable=True)  # overrides pattern.qty_per_unit if set

    order = relationship("Order", back_populates="order_patterns")
    pattern = relationship("Pattern", back_populates="order_patterns")


class MarkerRun(Base):
    __tablename__ = "marker_runs"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"), nullable=False)
    placements_json = Column(JSON, nullable=False)  # [{piece_id, x, y, rotation, instance}]
    total_length_cm = Column(Float, nullable=False)
    efficiency_pct = Column(Float, nullable=False)
    total_material_m = Column(Float, nullable=False)
    algorithm_params = Column(JSON, default={})
    created_at = Column(DateTime, default=datetime.utcnow)

    order = relationship("Order", back_populates="marker_runs")
