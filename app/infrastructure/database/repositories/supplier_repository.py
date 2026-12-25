from collections.abc import Sequence

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.application.ports.supplier_repository import (
    AbstractSupplierRepository,
)
from app.infrastructure.database.models import ProductSupplier, Supplier


class SqlAlchemySupplierRepository(AbstractSupplierRepository):
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_by_id(self, supplier_id: int) -> Supplier | None:
        return await self._session.get(Supplier, supplier_id)

    async def list_all(self) -> Sequence[Supplier]:
        result = await self._session.execute(select(Supplier).order_by(Supplier.id))
        return result.scalars().all()

    async def add(self, supplier: Supplier) -> Supplier:
        self._session.add(supplier)
        await self._session.flush()
        return supplier

    async def link_product(self, link: ProductSupplier) -> ProductSupplier:
        self._session.add(link)
        await self._session.flush()
        return link
