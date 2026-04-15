from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from app.database import get_db
from app.models import Fabric
from app.schemas import FabricCreate, FabricUpdate, FabricOut

router = APIRouter(prefix="/fabrics", tags=["fabrics"])


@router.get("/", response_model=List[FabricOut])
def list_fabrics(project_id: int, db: Session = Depends(get_db)):
    return db.query(Fabric).filter(Fabric.project_id == project_id).all()


@router.post("/", response_model=FabricOut, status_code=201)
def create_fabric(body: FabricCreate, db: Session = Depends(get_db)):
    fabric = Fabric(**body.model_dump())
    db.add(fabric)
    db.commit()
    db.refresh(fabric)
    return fabric


@router.get("/{fabric_id}", response_model=FabricOut)
def get_fabric(fabric_id: int, db: Session = Depends(get_db)):
    fabric = db.query(Fabric).filter(Fabric.id == fabric_id).first()
    if not fabric:
        raise HTTPException(status_code=404, detail="Fabric not found")
    return fabric


@router.put("/{fabric_id}", response_model=FabricOut)
def update_fabric(fabric_id: int, body: FabricUpdate, db: Session = Depends(get_db)):
    fabric = db.query(Fabric).filter(Fabric.id == fabric_id).first()
    if not fabric:
        raise HTTPException(status_code=404, detail="Fabric not found")
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(fabric, k, v)
    db.commit()
    db.refresh(fabric)
    return fabric


@router.delete("/{fabric_id}", status_code=204)
def delete_fabric(fabric_id: int, db: Session = Depends(get_db)):
    fabric = db.query(Fabric).filter(Fabric.id == fabric_id).first()
    if not fabric:
        raise HTTPException(status_code=404, detail="Fabric not found")
    db.delete(fabric)
    db.commit()
