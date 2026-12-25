from abc import ABC, abstractmethod
from collections.abc import Sequence

from app.infrastructure.database.models import Movement, StockItem


class AbstractStockRepository(ABC):
    @abstractmethod
    async def get_by_product_ids_for_update(
        self, product_ids: Sequence[int]
    ) -> dict[int, StockItem]:
        raise NotImplementedError

    @abstractmethod
    async def add_stock_item(self, stock_item: StockItem) -> None:
        raise NotImplementedError

    @abstractmethod
    async def add_movement(self, movement: Movement) -> None:
        raise NotImplementedError
