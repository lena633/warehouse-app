from abc import ABC, abstractmethod

from app.infrastructure.database.models import Sale


class AbstractSalesRepository(ABC):
    @abstractmethod
    async def get_by_idempotency_key(self, key: str) -> Sale | None:
        raise NotImplementedError

    @abstractmethod
    async def add(self, sale: Sale) -> Sale:
        raise NotImplementedError
