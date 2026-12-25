from collections.abc import Sequence

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.application.ports.stock_repository import AbstractStockRepository
from app.infrastructure.database.models import Movement, StockItem


class SqlAlchemyStockRepository(AbstractStockRepository):
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_by_product_ids_for_update(
        self, product_ids: Sequence[int]
    ) -> dict[int, StockItem]:
        unique_ids = sorted(set(product_ids))
        if not unique_ids:
            return {}

        stmt = (
            select(StockItem)
            .where(StockItem.product_id.in_(unique_ids))
            .order_by(StockItem.product_id)
            .with_for_update()
        )
        result = await self._session.execute(stmt)
        stocks = result.scalars().all()
        return {stock.product_id: stock for stock in stocks}

    async def add_stock_item(self, stock_item: StockItem) -> None:
        self._session.add(stock_item)
        await self._session.flush()

    async def add_movement(self, movement: Movement) -> None:
        self._session.add(movement)
        await self._session.flush()
