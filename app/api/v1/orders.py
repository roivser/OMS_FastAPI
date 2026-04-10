from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models import Order
from app.schemas.orders import OrderCreate, OrderResponse
from app.db.database import get_db
from app.services.order import create_order as service_create_order
from uuid import UUID

router = APIRouter(prefix="/orders", tags=["Orders"])


@router.post("/")
async def create_order(data: OrderCreate, session: AsyncSession = Depends(get_db)):
    return await service_create_order(user_id=UUID('12345678-1234-5678-1234-567812345678'), items=data, session=session)


@router.get("/")
async def get_orders(session: AsyncSession = Depends(get_db)) -> list[OrderResponse]:
    stmt = select(Order).options(selectinload(Order.items)).order_by(Order.created_at.desc())
    result = await session.execute(stmt)
    return result.scalars().all()
