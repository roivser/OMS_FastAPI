from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload


from app.models import Order
from app.models.user import User
from app.schemas.orders import OrderCreate, OrderResponse
from app.db.database import get_db
from app.services.order import create_order as service_create_order

from app.services.deps import get_current_user

router = APIRouter(prefix="/orders", tags=["Orders"])


@router.post("/", response_model=OrderResponse)
async def create_order(
        data: OrderCreate,
        session: AsyncSession = Depends(get_db),
        current_user: User = Depends(get_current_user)
):
    return await service_create_order(
        user_id=current_user.id,
        items=data,
        session=session
    )


@router.get("/", response_model=list[OrderResponse])
async def get_orders(
        session: AsyncSession = Depends(get_db),
        current_user: User = Depends(get_current_user)
):
    # Фильтруем заказы: показываем только те, что принадлежат текущему юзеру
    stmt = (
        select(Order)
        .where(Order.user_id == current_user.id)
        .options(selectinload(Order.items))
        .order_by(Order.created_at.desc())
    )
    result = await session.execute(stmt)
    return result.scalars().all()
