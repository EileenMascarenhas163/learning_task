from sqlalchemy.orm import Session
from app.repositories.shipment_repository import ShipmentRepository
from app.repositories.order_repository import OrderRepository
from app.models.orm import Shipment as ShipmentModel
from fastapi import HTTPException

class ShipmentService:
    @staticmethod
    def create_shipment(db: Session, shipment_data: dict):
        """
        Creates a new shipment record for an order.
        """
        order = OrderRepository.get_by_id(db, shipment_data['order_id'])
        if not order:
            return None
            
        # Regression check: Prevent shipments for cancelled orders
        if order.status != 'confirmed':
            return None
        
        db_shipment = ShipmentModel(**shipment_data)
        ShipmentRepository.add(db, db_shipment)
        
        # Update order status to shipped
        order.status = 'shipped'
        
        db.commit()
        db.refresh(db_shipment)
        return db_shipment

    @staticmethod
    def get_shipment(db: Session, shipment_id: str):
        return ShipmentRepository.get_by_id(db, shipment_id)

    @staticmethod
    def update_shipment_status(db: Session, shipment_id: str, status: str):
        shipment = ShipmentRepository.get_by_id(db, shipment_id)
        if not shipment:
            raise HTTPException(status_code=404, detail="Shipment not found")

        updated_shipment = ShipmentRepository.update_status(db, shipment, status)
        if status == 'delivered':
            from app.services.order_service import OrderService
            OrderService.update_order_status(db, shipment.order_id, 'delivered')
        elif status == 'in-transit':
            from app.services.order_service import OrderService
            OrderService.update_order_status(db, shipment.order_id, 'shipped')
        elif status == 'cancelled':
            from app.services.order_service import OrderService
            OrderService.update_order_status(db, shipment.order_id, 'cancelled')
        db.commit()
        db.refresh(updated_shipment)
        return updated_shipment