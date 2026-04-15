import io
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from typing import List
from shapely.geometry import Polygon

from app.database import get_db
from app.models import Pattern
from app.schemas import PatternCreate, PatternUpdate, PatternOut

router = APIRouter(prefix="/patterns", tags=["patterns"])


def _calc_area(polygon_json: List[List[float]]) -> float:
    if len(polygon_json) < 3:
        return 0.0
    try:
        return Polygon(polygon_json).area
    except Exception:
        return 0.0


@router.get("/", response_model=List[PatternOut])
def list_patterns(project_id: int, db: Session = Depends(get_db)):
    return db.query(Pattern).filter(Pattern.project_id == project_id).all()


@router.post("/", response_model=PatternOut, status_code=201)
def create_pattern(body: PatternCreate, db: Session = Depends(get_db)):
    data = body.model_dump()
    data["area_cm2"] = _calc_area(data["polygon_json"])
    pat = Pattern(**data)
    db.add(pat)
    db.commit()
    db.refresh(pat)
    return pat


@router.get("/{pattern_id}", response_model=PatternOut)
def get_pattern(pattern_id: int, db: Session = Depends(get_db)):
    pat = db.query(Pattern).filter(Pattern.id == pattern_id).first()
    if not pat:
        raise HTTPException(status_code=404, detail="Pattern not found")
    return pat


@router.put("/{pattern_id}", response_model=PatternOut)
def update_pattern(pattern_id: int, body: PatternUpdate, db: Session = Depends(get_db)):
    pat = db.query(Pattern).filter(Pattern.id == pattern_id).first()
    if not pat:
        raise HTTPException(status_code=404, detail="Pattern not found")
    data = body.model_dump(exclude_none=True)
    if "polygon_json" in data:
        data["area_cm2"] = _calc_area(data["polygon_json"])
    for k, v in data.items():
        setattr(pat, k, v)
    db.commit()
    db.refresh(pat)
    return pat


@router.delete("/{pattern_id}", status_code=204)
def delete_pattern(pattern_id: int, db: Session = Depends(get_db)):
    pat = db.query(Pattern).filter(Pattern.id == pattern_id).first()
    if not pat:
        raise HTTPException(status_code=404, detail="Pattern not found")
    db.delete(pat)
    db.commit()


@router.post("/import-dxf", response_model=dict)
async def import_dxf(file: UploadFile = File(...)):
    """Parse a DXF file and extract polygon vertices (cm)."""
    try:
        import ezdxf
        content = await file.read()
        doc = ezdxf.read(io.StringIO(content.decode("utf-8", errors="replace")))
        msp = doc.modelspace()

        vertices = []
        for entity in msp:
            if entity.dxftype() == "LWPOLYLINE":
                vertices = [[p[0], p[1]] for p in entity.get_points()]
                break
            elif entity.dxftype() == "POLYLINE":
                vertices = [[v.dxf.location.x, v.dxf.location.y] for v in entity.vertices]
                break

        if not vertices:
            raise HTTPException(status_code=422, detail="No polygon found in DXF file")

        area = _calc_area(vertices)
        return {"polygon_json": vertices, "area_cm2": round(area, 4)}

    except ImportError:
        raise HTTPException(status_code=500, detail="ezdxf not installed")
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"DXF parse error: {str(e)}")
