from datetime import datetime
import enum
from uuid import UUID, uuid4

from sqlalchemy import String, ForeignKey, DECIMAL, Integer
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base


class Status(enum.Enum):
    PENDING = "PENDING"
    PAID = "PAID"
    SHIPPED = "SHIPPED"
    CANCELLED = "CANCELLED"


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[UUID] = mapped_column(primary_key=True, index=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id"))
    status: Mapped[Status] = mapped_column()
    total_amount: Mapped[DECIMAL] = mapped_column()
    created_at: Mapped[datetime] = mapped_column(String(120), default=datetime.now)


class OrderItem(Base):
    __tablename__ = "order_items"

    id: Mapped[UUID] = mapped_column(primary_key=True, index=True, default=uuid4)
    order_id: Mapped[UUID] = mapped_column(ForeignKey(Order.id))
    product_id: Mapped[UUID] = mapped_column(ForeignKey("products.id"))
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    price_at_purchase: Mapped[DECIMAL] = mapped_column(nullable=False)

