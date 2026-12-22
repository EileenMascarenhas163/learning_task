from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.orm import FulfilmentCentre

class FulfilmentCentreRepository:
    @staticmethod
    def get_by_id(db: Session, centre_id: str) -> FulfilmentCentre | None:
        return db.get(FulfilmentCentre, centre_id)

    @staticmethod
    def get_all(db: Session, skip: int = 0, limit: int = 100) -> list[FulfilmentCentre]:
        stmt = select(FulfilmentCentre).offset(skip).limit(limit)
        return list(db.scalars(stmt).all())

    @staticmethod
    def add(db: Session, centre: FulfilmentCentre) -> FulfilmentCentre:
        db.add(centre)
        return centre

    @staticmethod
    def delete(db: Session, centre: FulfilmentCentre) -> None:
        db.delete(centre)

    @staticmethod
    def get_by_city(db: Session, city: str) -> list[FulfilmentCentre]:
        stmt = select(FulfilmentCentre).where(FulfilmentCentre.city == city)
        return list(db.scalars(stmt).all())

    @staticmethod
    def update(db: Session, centre: FulfilmentCentre, update_data: dict) -> FulfilmentCentre:
        for key, value in update_data.items():
            if value is not None:
                setattr(centre, key, value)
        return centre