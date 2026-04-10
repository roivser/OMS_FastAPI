from fastapi import APIRouter, Depends
from sqlalchemy import select

from app.db.database import get_db
from app.models import Product
from app.schemas.products import ProductCreate, ProductResponse

router = APIRouter(prefix="/products", tags=["Products"])


@router.post("/")
async def create_product(data: ProductCreate, session=Depends(get_db)):
    product = Product(**data.model_dump())

    session.add(product)
    await session.commit()
    await session.refresh(product)

    return product


@router.get("/")
async def get_products(session=Depends(get_db), limit: int = 10, offset: int = 0) -> list[ProductResponse]:
    stmt = select(Product).limit(limit).offset(offset)
    result = await session.execute(stmt)
    products = result.scalars().all()

    return products
