import os

os.environ["DATABASE_URL"] = (
    "postgresql+asyncpg://warehouse_user:warehouse_password@127.0.0.1:5432/warehouse_test_db"
)

from collections.abc import AsyncIterator

import pytest_asyncio

from app.infrastructure.database.connection import AsyncSessionLocal, engine
from app.infrastructure.database.models import Base
from app.infrastructure.database.seed import seed_initial_data


@pytest_asyncio.fixture(autouse=True)
async def prepare_test_database() -> AsyncIterator[None]:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSessionLocal() as session:
        await seed_initial_data(session)

    yield
