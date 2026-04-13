from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models import Product, Order
from app.models.order import Status, OrderItem
from app.schemas.orders import OrderCreate


async def create_order(user_id: UUID, items: OrderCreate, session: AsyncSession):
    product_ids = [item.product_id for item in items.items]
    stmt = select(Product).where(Product.id.in_(product_ids)).with_for_update()
    result = await session.execute(stmt)
    db_products = result.scalars().all()

    total_amount = 0
    order = Order(user_id=user_id, status=Status.PENDING, phone=items.phone, name=items.name)
    products_map = {p.id: p for p in db_products}

    for item in items.items:
        prod = products_map.get(item.product_id)

        if not prod:
            raise HTTPException(status_code=404, detail=f"Product {item.product_id} not found")

        if prod.stock_quantity < item.quantity:
            raise HTTPException(status_code=400, detail=f"Not enough stock for product {item.product_id}")

        prod.stock_quantity -= item.quantity
        total_amount = total_amount + prod.price * item.quantity

        order_item = OrderItem(
            product_id=item.product_id,
            quantity=item.quantity,
            price_at_purchase=prod.price
        )
        order.items.append(order_item)

    order.total_amount = total_amount
    session.add(order)
    await session.commit()

    # Сразу запрашиваем заказ со всеми привязанными items
    stmt = (
        select(Order)
        .where(Order.id == order.id)
        .options(selectinload(Order.items))
    )
    result = await session.execute(stmt)
    complete_order = result.scalar_one()

    return complete_order
