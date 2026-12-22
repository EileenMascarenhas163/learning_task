from datetime import datetime
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr, Field, field_validator
from sqlalchemy.orm import Session
from app.models.orm import Customer as CustomerModel # Corrected import
from app.api.v1.auth import ensure_customer_or_admin, get_current_user, password_hash
from app.schemas.customer import Customer as CustomerSchema
from app.services.customer_service import CustomerService
from db.session import get_db

from app.api.v1.auth import password_hash

class SignupRequest(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    email: EmailStr
    phone_number: str = Field(pattern=r'^\d{10}$')
    address: str = Field(min_length=5, max_length=500)
    city: str = Field(min_length=2, max_length=100)
    password: str = Field(min_length=8, max_length=128)

    @field_validator('name', 'address', 'city')
    @classmethod
    def validate_trimmed_text(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError('Value is too short')
        return value
router = APIRouter(
    prefix="/customers", 
    tags=["Customers"],
   
)
@router.post("/signup", status_code=status.HTTP_201_CREATED)
def signup(data: SignupRequest, db: Session = Depends(get_db)):
    signup_data = data.model_dump()
    # Simple signup logic
    if db.query(CustomerModel).filter(CustomerModel.email == signup_data['email']).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    
    new_customer = CustomerModel(
        customer_id=f"CUST{int(datetime.now().timestamp())}",
        name=signup_data['name'],
        email=signup_data['email'],
        address=signup_data['address'],
        city=signup_data.get('city'),
        phone_number=signup_data['phone_number'],
        hashed_password=password_hash.hash(signup_data['password'])
    )
    db.add(new_customer)
    db.commit()
    return {"message": "User created successfully"}


@router.get("/", response_model=List[CustomerSchema], status_code=status.HTTP_200_OK)
def list_customers(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.get("role") != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin access required")
    return db.query(CustomerModel).all()


@router.post("/", response_model=CustomerSchema, status_code=status.HTTP_201_CREATED, dependencies=[Depends(get_current_user)])
def add_customer(customer: CustomerSchema, db: Session = Depends(get_db)):
    db_customer = CustomerService.create_customer(db, customer.model_dump())
    if not db_customer:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, 
            detail="Customer already exists"
        )
    return db_customer

@router.get("/{customer_id}", response_model=CustomerSchema, status_code=status.HTTP_200_OK)
def read_customer(
    customer_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ensure_customer_or_admin(current_user, customer_id)
    customer = CustomerService.get_customer(db, customer_id)
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    return customer


@router.patch("/{customer_id}", response_model=CustomerSchema, status_code=status.HTTP_200_OK)
def update_customer(
    customer_id: str,
    update_data: dict,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ensure_customer_or_admin(current_user, customer_id)
    updated_customer = CustomerService.update_customer(db, customer_id, update_data)
    if not updated_customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    return updated_customer