from uuid import UUID, uuid4

from sqlalchemy import String, Text, DECIMAL
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .base import Base


class Product(Base):
    __tablename__ = "products"

    id: Mapped[UUID] = mapped_column(primary_key=True, index=True, default=uuid4)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    price: Mapped[DECIMAL] = mapped_column(nullable=False)
    
    order = relationship("Order", back_populates="products")