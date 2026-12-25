from abc import ABC, abstractmethod
from collections.abc import Sequence

from app.infrastructure.database.models import ProductSupplier, Supplier


class AbstractSupplierRepository(ABC):
    @abstractmethod
    async def get_by_id(self, supplier_id: int) -> Supplier | None:
        raise NotImplementedError

    @abstractmethod
    async def list_all(self) -> Sequence[Supplier]:
        raise NotImplementedError

    @abstractmethod
    async def add(self, supplier: Supplier) -> Supplier:
        raise NotImplementedError

    @abstractmethod
    async def link_product(self, link: ProductSupplier) -> ProductSupplier:
        raise NotImplementedError
