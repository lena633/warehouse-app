from abc import ABC, abstractmethod
from collections.abc import Sequence

from app.infrastructure.database.models import Product


class AbstractProductRepository(ABC):
    @abstractmethod
    async def get_by_id(self, product_id: int) -> Product | None:
        raise NotImplementedError

    @abstractmethod
    async def get_by_sku(self, sku: str) -> Product | None:
        raise NotImplementedError

    @abstractmethod
    async def list_all(self) -> Sequence[Product]:
        raise NotImplementedError

    @abstractmethod
    async def add(self, product: Product) -> Product:
        raise NotImplementedError
