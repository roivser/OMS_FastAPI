import decimal
from uuid import UUID
from datetime import datetime

from .base import Base
from pydantic import Field

from ..models.order import Status


class OrderItemCreate(Base):
    product_id: UUID = Field(..., alias="productId")
    quantity: int = Field(..., alias="quantity", gt=0)


class OrderCreate(Base):
    items: list[OrderItemCreate] = Field(..., min_length=1)
    phone: str
    name: str


class OrderItemResponse(OrderItemCreate):
    id: UUID
    product_id: UUID
    quantity: int
    price_at_purchase: float


class OrderResponse(Base):
    id: UUID = Field(..., alias="id")
    items: list[OrderItemResponse]
    status: Status = Field(..., alias="status")
    total_amount: decimal.Decimal = Field(..., alias="totalAmount")
    created_at: datetime = Field(..., alias="createdAt")
    phone: str | None = None
    name: str | None = None


class OrderStatusUpdate(Base):
    status: str
