from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.application.ports.sales_repository import AbstractSalesRepository
from app.infrastructure.database.models import Sale


class SqlAlchemySalesRepository(AbstractSalesRepository):
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_by_idempotency_key(self, key: str) -> Sale | None:
        stmt = (
            select(Sale)
            .options(selectinload(Sale.items))
            .where(Sale.idempotency_key == key)
        )
        result = await self._session.execute(stmt)
        return result.scalar_one_or_none()

    async def add(self, sale: Sale) -> Sale:
        self._session.add(sale)
        await self._session.flush()
        return sale
