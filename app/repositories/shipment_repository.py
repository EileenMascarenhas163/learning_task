from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.orm import Shipment

class ShipmentRepository:
    @staticmethod
    def get_by_id(db: Session, shipment_id: str) -> Shipment | None:
        return db.get(Shipment, shipment_id)

    @staticmethod
    def get_all(db: Session, skip: int = 0, limit: int = 100) -> list[Shipment]:
        stmt = select(Shipment).offset(skip).limit(limit)
        return list(db.scalars(stmt).all())

    @staticmethod
    def get_by_order_id(db: Session, order_id: str) -> list[Shipment]:
        stmt = select(Shipment).where(Shipment.order_id == order_id)
        return list(db.scalars(stmt).all())

    @staticmethod
    def add(db: Session, shipment: Shipment) -> Shipment:
        db.add(shipment)
        return shipment

    @staticmethod
    def update_status(db: Session, shipment: Shipment, status: str) -> Shipment:
        shipment.status = status
        return shipment