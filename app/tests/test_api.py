import pytest

# Говорим pytest, что все тесты в этом файле — асинхронные
pytestmark = pytest.mark.asyncio


async def test_register_user(async_client):
    """Тест: Может ли новый пользователь зарегистрироваться?"""
    response = await async_client.post(
        "/api/v1/auth/register",
        json={"email": "test@example.com", "password": "securepassword"}
    )

    assert response.status_code == 200
    data = response.json()
    assert data["email"] == "test@example.com"
    assert "id" in data


async def test_login_user(async_client):
    """Тест: Может ли пользователь войти и получить токен?"""
    # 1. Сначала регистрируем
    await async_client.post(
        "/api/v1/auth/register",
        json={"email": "login@example.com", "password": "securepassword"}
    )

    # 2. Пытаемся войти (FastAPI OAuth2 ждет Form Data)
    response = await async_client.post(
        "/api/v1/auth/login",
        data={"username": "login@example.com", "password": "securepassword"},
        headers={"Content-Type": "application/x-www-form-urlencoded"}
    )

    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"


async def test_get_products_empty(async_client):
    """Тест: Отдает ли витрина пустой список, если товаров еще нет?"""
    response = await async_client.get("/api/v1/products/")

    assert response.status_code == 200
    assert response.json() == []  # Так как БД пустая (создана только для теста)