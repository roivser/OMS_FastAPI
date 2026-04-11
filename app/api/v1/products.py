from fastapi import APIRouter, Depends
from sqlalchemy import select
from fastapi import status

from app.db.database import get_db
from app.models import Product, User
from app.schemas.products import ProductCreate, ProductResponse
from app.services.deps import get_current_admin

router = APIRouter(prefix="/products", tags=["Products"])


@router.post("/", response_model=ProductResponse, status_code=status.HTTP_201_CREATED)
async def create_product(data: ProductCreate, session=Depends(get_db), admin: User = Depends(get_current_admin)):
    product = Product(**data.model_dump())

    session.add(product)
    await session.commit()
    await session.refresh(product)

    return product


@router.get("/", status_code=status.HTTP_200_OK)
async def get_products(session=Depends(get_db), limit: int = 10, offset: int = 0) -> list[ProductResponse]:
    stmt = select(Product).limit(limit).offset(offset)
    result = await session.execute(stmt)
    products = result.scalars().all()

    return products
