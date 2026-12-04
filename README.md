# 📦 Order Management System (OMS)

Полнофункциональная система управления заказами с транзакционной целостностью и современным UI. Проект демонстрирует реализацию сложной бизнес-логики на бэкенде и её интеграцию с динамичным фронтендом.

---

## 🚀 Стек технологий

### **Backend**
* **Python 3.12** + **FastAPI** (Async)
* **SQLAlchemy 2.0** (Async ORM)
* **PostgreSQL** (Database)
* **Alembic** (Миграции базы данных)
* **Pydantic V2** (Валидация данных)

### **Frontend**
* **React 18** + **TypeScript**
* **Vite** (Сборка)
* **Tailwind CSS v4** (Стилизация)
* **Axios** (Работа с API)

---

## ✨ Ключевые возможности

* **ACID Transactions:** Использование `SELECT FOR UPDATE` для предотвращения Race Condition при списании остатков товара.
* **Async Architecture:** Полностью асинхронный бэкенд для высокой производительности под нагрузкой.
* **Dashboard:** Визуализация заказов со статусами и суммами в реальном времени.
* **Admin Panel:** Интерфейс для добавления новых товаров на витрину.
* **Containerization:** Полная упаковка в Docker для развертывания одной командой.

---

## 🛠 Запуск проекта

Убедитесь, что у вас установлен **Docker** и **Docker Compose**.

1. Клонируйте репозиторий:
   ```bash
   git clone https://github.com/roivser/OMS_FastAPI.git
   cd OMS_FastAPI
   ```

2. Запустите проект:
   ```bash
   docker-compose up --build
   ```

3. После запуска сервисы доступны по адресам:
   * **Frontend:** [http://localhost](http://localhost)
   * **Swagger UI (API Docs):** [http://localhost:8000/docs](http://localhost:8000/docs)

---

## 🏗 Структура проекта

* `/app` — Бэкенд на FastAPI (Модели, Роуты, Сервисы).
* `/frontend` — Фронтенд на React.
* `/alembic` — Скрипты миграций БД.
* `docker-compose.yml` — Оркестрация контейнеров.
## CORS

Production: set `CORS_ALLOWED_ORIGINS` in `.env` to the comma-separated frontend origins (scheme, hostname and optional port; no trailing slash). Wildcard origins are ignored. The defaults support local development only.
