from fastapi import APIRouter, Depends
from uuid import UUID

from app.db.database import get_db
from app.schemas.orders import OrderCreate
from app.services.order import create_order as service_create_order

router = APIRouter(prefix="/orders", tags=["Orders"])


@router.post("/")
async def create_order(data: OrderCreate, session=Depends(get_db)):
    return await service_create_order(user_id=UUID('12345678-1234-5678-1234-567812345678'), items=data, session=session)
