from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker

from app.core.config import settings

engine = create_async_engine(url=settings.DATABASE_URL, echo=True)

async_session = async_sessionmaker(engine, expire_on_commit=False, autoflush=False)


async def get_db():
    async with async_session() as session:
        yield session
