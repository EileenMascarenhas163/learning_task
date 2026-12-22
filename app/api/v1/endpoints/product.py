from typing import List, Optional
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.api.v1.auth import get_current_user
from app.models.orm import Product as ProductModel
from app.repositories.product_repository import ProductRepository
from app.schemas.product import Product as ProductSchema, ProductCreate, ProductUpdate
from app.services.product_service import ProductService
from db.session import get_db

router = APIRouter(prefix="/products", tags=["Products"], dependencies=[Depends(get_current_user)])


@router.post("/", response_model=ProductSchema, status_code=status.HTTP_201_CREATED)
def add_product(product: ProductCreate, db: Session = Depends(get_db)):
    product_id = f"PROD{uuid4().hex[:12].upper()}"
    return ProductService.create_product(
        db,
        {
            "product_id": product_id,
            **product.model_dump(),
        },
    )


@router.get("/", response_model=List[ProductSchema], status_code=status.HTTP_200_OK)
def list_products(
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=100),
    search: Optional[str] = None,
    category: Optional[str] = None,
    db: Session = Depends(get_db),
):
    stmt = select(ProductModel)
    if search:
        term = f"%{search.strip()}%"
        stmt = stmt.where(or_(ProductModel.name.ilike(term), ProductModel.product_id.ilike(term)))
    if category and category.strip():
        stmt = stmt.where(ProductModel.category == category.strip())

    stmt = stmt.offset(skip).limit(limit)
    return list(db.scalars(stmt).all())


@router.patch("/{product_id}", response_model=ProductSchema, status_code=status.HTTP_200_OK)
def update_product(product_id: str, product_data: ProductUpdate, db: Session = Depends(get_db)):
    product = ProductRepository.get_by_id(db, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    for key, value in product_data.model_dump(exclude_unset=True).items():
        setattr(product, key, value)
    db.commit()
    db.refresh(product)
    return product


@router.get("/{product_id}", response_model=ProductSchema, status_code=status.HTTP_200_OK)
def read_product(product_id: str, db: Session = Depends(get_db)):
    product = ProductService.get_product(db, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(product_id: str, db: Session = Depends(get_db)):
    success = ProductService.delete_product(db, product_id)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )
    return None
