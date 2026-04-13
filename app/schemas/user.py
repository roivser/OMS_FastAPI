from pydantic import EmailStr, ConfigDict
from .base import Base
from uuid import UUID


class UserCreate(Base):
    email: EmailStr
    password: str


class UserUpdate(Base):
    email: str | None = None
    password: str | None = None
    name: str | None = None
    phone: str | None = None


class UserResponse(Base):
    id: UUID
    email: EmailStr
    is_admin: bool
    name: str | None = None
    phone: str | None = None


class Token(Base):
    access_token: str
    token_type: str
