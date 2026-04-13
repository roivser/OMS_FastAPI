from fastapi import APIRouter, Depends, BackgroundTasks
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.email import send_new_order_email
from app.models import Order, Product
from app.models.user import User
from app.schemas.orders import OrderCreate, OrderResponse
from app.db.database import get_db
from app.services.order import create_order as service_create_order

from app.services.deps import get_current_user

router = APIRouter(prefix="/orders", tags=["Orders"])


@router.post("/", response_model=OrderResponse)
async def create_order(
        data: OrderCreate,
        background_tasks: BackgroundTasks,
        session: AsyncSession = Depends(get_db),
        current_user: User = Depends(get_current_user)
):
    complete_order = await service_create_order(
        user_id=current_user.id,
        items=data,
        session=session
    )

    # Достаем названия товаров
    product_ids = [item.product_id for item in complete_order.items]
    stmt = select(Product).where(Product.id.in_(product_ids))
    result = await session.execute(stmt)
    products = result.scalars().all()

    # Делаем словарик: строковый UUID -> Название товара
    product_names = {str(p.id): p.name for p in products}

    background_tasks.add_task(
        send_new_order_email,
        order=complete_order,
        user_email=current_user.email,
        admin_email=settings.ADMIN_EMAIL,
        product_names=product_names  # Передаем словарик в письмо
    )

    return complete_order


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
