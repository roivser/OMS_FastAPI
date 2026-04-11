from pydantic import EmailStr, ConfigDict
from .base import Base
from uuid import UUID


class UserCreate(Base):
    email: EmailStr
    password: str


class UserResponse(Base):
    id: UUID
    email: EmailStr
    is_admin: bool


class Token(Base):
    access_token: str
    token_type: str
