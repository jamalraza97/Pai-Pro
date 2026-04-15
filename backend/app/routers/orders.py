from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from typing import List

from app.database import get_db
from app.models import Order, OrderPattern, Pattern
from app.schemas import OrderCreate, OrderUpdate, OrderOut

router = APIRouter(prefix="/orders", tags=["orders"])


def _load_order(order_id: int, db: Session) -> Order:
    order = (
        db.query(Order)
        .options(
            joinedload(Order.order_patterns).joinedload(OrderPattern.pattern)
        )
        .filter(Order.id == order_id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order


@router.get("/", response_model=List[OrderOut])
def list_orders(project_id: int, db: Session = Depends(get_db)):
    return (
        db.query(Order)
        .options(joinedload(Order.order_patterns).joinedload(OrderPattern.pattern))
        .filter(Order.project_id == project_id)
        .all()
    )


@router.post("/", response_model=OrderOut, status_code=201)
def create_order(body: OrderCreate, db: Session = Depends(get_db)):
    data = body.model_dump()
    patterns = data.pop("patterns", [])

    order = Order(**data)
    db.add(order)
    db.flush()

    for item in patterns:
        op = OrderPattern(order_id=order.id, **item)
        db.add(op)

    db.commit()
    return _load_order(order.id, db)


@router.get("/{order_id}", response_model=OrderOut)
def get_order(order_id: int, db: Session = Depends(get_db)):
    return _load_order(order_id, db)


@router.put("/{order_id}", response_model=OrderOut)
def update_order(order_id: int, body: OrderUpdate, db: Session = Depends(get_db)):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    data = body.model_dump(exclude_none=True)
    patterns = data.pop("patterns", None)

    for k, v in data.items():
        setattr(order, k, v)

    if patterns is not None:
        db.query(OrderPattern).filter(OrderPattern.order_id == order_id).delete()
        for item in patterns:
            op = OrderPattern(order_id=order.id, **item)
            db.add(op)

    db.commit()
    return _load_order(order_id, db)


@router.delete("/{order_id}", status_code=204)
def delete_order(order_id: int, db: Session = Depends(get_db)):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    db.delete(order)
    db.commit()
