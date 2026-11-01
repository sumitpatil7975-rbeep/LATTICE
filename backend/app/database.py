from collections.abc import AsyncIterator
from urllib.parse import urlsplit

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from .config import get_settings

settings = get_settings()
database_host = urlsplit(settings.async_database_url).hostname or ""
is_cloud_database = (
    database_host.endswith(".neon.tech")
    or database_host.endswith(".supabase.co")
    or database_host.endswith(".supabase.com")
    or "supabase" in database_host
)
connect_args: dict = {"statement_cache_size": 0}
if is_cloud_database:
    connect_args.update({"ssl": "require"})
engine = create_async_engine(
    settings.async_database_url,
    pool_pre_ping=True,
    pool_size=1 if is_cloud_database else 2,
    max_overflow=0,
    connect_args=connect_args,
)

SessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


async def get_db() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as session:
        yield session
