import shutil
import uuid
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy import select
from fastapi import status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.database import get_db
from app.models import Product, User
from app.schemas.products import ProductCreate, ProductResponse, ProductUpdate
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


@router.post("/upload")
async def upload_image(
        file: UploadFile = File(...),
        admin: User = Depends(get_current_admin)
):
    """Загрузить картинку и получить ссылку на неё"""
    # Генерируем уникальное имя файла, чтобы картинки не перезаписывали друг друга
    ext = file.filename.split('.')[-1]
    unique_filename = f"{uuid.uuid4()}.{ext}"
    file_path = f"uploads/{unique_filename}"

    # Сохраняем файл на диск
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    # Возвращаем путь, который фронтенд запишет в базу данных
    return {"image_url": f"/{file_path}"}


@router.put("/{product_id}", response_model=ProductResponse)
async def update_product(
        product_id: UUID,
        data: ProductUpdate,
        session: AsyncSession = Depends(get_db),
        admin: User = Depends(get_current_admin)
):
    """Отредактировать существующий товар"""
    product = await session.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Товар не найден")

    # Обновляем только те поля, которые прислал фронтенд
    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(product, key, value)

    await session.commit()
    await session.refresh(product)
    return product


@router.delete("/{product_id}")
async def delete_product(
        product_id: UUID,
        session: AsyncSession = Depends(get_db),
        admin: User = Depends(get_current_admin)
):
    """Удалить товар"""
    product = await session.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Товар не найден")

    await session.delete(product)
    await session.commit()
    return {"detail": "Товар успешно удален"}
