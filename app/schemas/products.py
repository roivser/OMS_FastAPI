import decimal
from uuid import UUID

from .base import Base
from pydantic import Field, ConfigDict


class ProductCreate(Base):
    name: str = Field(..., max_length=120)
    description: str = Field(...)
    price: decimal.Decimal = Field(..., decimal_places=2, ge=0)
    stock_quantity: int = Field(..., ge=0)
    image_url: str | None = None


class ProductUpdate(Base):
    name: str | None = None
    description: str | None = None
    price: float | None = None
    stock_quantity: int | None = None
    image_url: str | None = None


class ProductResponse(ProductCreate):
    id: UUID = Field(..., alias="id")
