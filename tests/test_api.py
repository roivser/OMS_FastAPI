import pytest
from app.main import app
from app.services.deps import get_current_admin, get_current_user

pytestmark = pytest.mark.asyncio

# ВАЖНО: Временно отключаем проверку на админа для тестов,
# чтобы наш обычный тестовый юзер мог создать товар для проверки корзины
app.dependency_overrides[get_current_admin] = get_current_user


async def test_register_user(async_client):
    """Тест: Может ли новый пользователь зарегистрироваться?"""
    response = await async_client.post(
        "/api/v1/auth/register",
        json={"email": "test@example.com", "password": "securepassword"}
    )
    assert response.status_code in [200, 201]
    data = response.json()
    assert data["email"] == "test@example.com"
    assert "id" in data


async def test_login_user(async_client):
    """Тест: Может ли пользователь войти и получить токен?"""
    await async_client.post(
        "/api/v1/auth/register",
        json={"email": "login@example.com", "password": "securepassword"}
    )

    response = await async_client.post(
        "/api/v1/auth/login",
        data={"username": "login@example.com", "password": "securepassword"},
        headers={"Content-Type": "application/x-www-form-urlencoded"}
    )

    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data


async def test_get_products_empty(async_client):
    """Тест: Отдает ли витрина пустой список, если товаров еще нет?"""
    response = await async_client.get("/api/v1/products/")
    assert response.status_code == 200
    assert response.json() == []


async def test_create_order_success(async_client):
    """Тест: Успешное оформление заказа и списание остатков со склада"""

    await async_client.post("/api/v1/auth/register", json={"email": "client@example.com", "password": "pass"})
    login_resp = await async_client.post(
        "/api/v1/auth/login",
        data={"username": "client@example.com", "password": "pass"},
        headers={"Content-Type": "application/x-www-form-urlencoded"}
    )
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    prod_resp = await async_client.post(
        "/api/v1/products/",
        json={"name": "Тестовый Ноутбук", "description": "Описание", "price": 1000.0, "stock_quantity": 5},
        headers=headers
    )
    assert prod_resp.status_code in [200, 201]
    product_id = prod_resp.json()["id"]

    order_payload = {
        "name": "Иван Тестов",
        "phone": "+79991234567",
        "items": [{"productId": product_id, "quantity": 2}]
    }
    order_resp = await async_client.post("/api/v1/orders/", json=order_payload, headers=headers)

    assert order_resp.status_code in [200, 201]
    order_data = order_resp.json()

    assert order_data["name"] == "Иван Тестов"
    assert order_data["totalAmount"] == "2000.00"
    assert order_data["status"] == "PENDING"

    check_stock_resp = await async_client.get("/api/v1/products/")
    products = check_stock_resp.json()
    updated_product = next(p for p in products if p["id"] == product_id)
    assert updated_product["stock_quantity"] == 3


async def test_create_order_insufficient_stock(async_client):
    """Тест: Ошибка при попытке купить больше товара, чем есть на складе"""

    await async_client.post("/api/v1/auth/register", json={"email": "client2@example.com", "password": "pass"})
    login_resp = await async_client.post(
        "/api/v1/auth/login",
        data={"username": "client2@example.com", "password": "pass"},
        headers={"Content-Type": "application/x-www-form-urlencoded"}
    )
    headers = {"Authorization": f"Bearer {login_resp.json()['access_token']}"}

    prod_resp = await async_client.post(
        "/api/v1/products/",
        json={"name": "Дефицитный товар", "description": "Мало", "price": 500.0, "stock_quantity": 1},
        headers=headers
    )
    product_id = prod_resp.json()["id"]

    order_payload = {
        "name": "Жадный Клиент",
        "phone": "123",
        "items": [{"productId": product_id, "quantity": 5}]
    }
    order_resp = await async_client.post("/api/v1/orders/", json=order_payload, headers=headers)

    assert order_resp.status_code == 400