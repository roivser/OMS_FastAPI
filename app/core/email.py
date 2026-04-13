from fastapi_mail import FastMail, MessageSchema, ConnectionConfig, MessageType
from pydantic import EmailStr
from app.models.order import Order

from .config import settings

conf = ConnectionConfig(
    MAIL_USERNAME=settings.MAIL_USERNAME,
    MAIL_PASSWORD=settings.MAIL_PASSWORD,
    MAIL_FROM=settings.MAIL_FROM,
    MAIL_PORT=settings.MAIL_PORT,
    MAIL_SERVER=settings.MAIL_SERVER,
    MAIL_STARTTLS=settings.MAIL_STARTTLS,
    MAIL_SSL_TLS=settings.MAIL_SSL_TLS,
    USE_CREDENTIALS=settings.USE_CREDENTIALS,
    VALIDATE_CERTS=settings.VALIDATE_CERTS
)


async def send_new_order_email(order: Order, user_email: str, admin_email: EmailStr):
    """Генерирует HTML-письмо и отправляет его админу"""

    # Собираем красивое письмо с использованием HTML
    html_content = f"""
    <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #2563eb;">Новый заказ в OMS System!</h2>
        <p><strong>ID Заказа:</strong> {order.id}</p>
        <p><strong>Клиент (email):</strong> {user_email}</p>
        <p><strong>Телефон для связи:</strong> {order.phone or 'Не указан'}</p>

        <h3 style="margin-top: 20px;">Позиции:</h3>
        <ul>
            {"".join([f"<li>Товар ID: {item.product_id} — {item.quantity} шт. (по {item.price_at_purchase} ₽)</li>" for item in order.items])}
        </ul>

        <h3 style="background-color: #f1f5f9; padding: 10px; border-radius: 5px;">
            Итоговая сумма: <span style="color: #10b981;">{order.total_amount} ₽</span>
        </h3>
    </div>
    """

    message = MessageSchema(
        subject=f"🔥 Новый заказ на {order.total_amount} ₽",
        recipients=[admin_email],  # Список получателей (наш админ)
        body=html_content,
        subtype=MessageType.html
    )

    fm = FastMail(conf)
    await fm.send_message(message)
    print(f"Письмо о заказе {order.id} успешно отправлено!")
