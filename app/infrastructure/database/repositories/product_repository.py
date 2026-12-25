from collections.abc import Sequence

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.application.ports.product_repository import AbstractProductRepository
from app.infrastructure.database.models import Product


class SqlAlchemyProductRepository(AbstractProductRepository):
    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_by_id(self, product_id: int) -> Product | None:
        return await self._session.get(Product, product_id)

    async def get_by_sku(self, sku: str) -> Product | None:
        result = await self._session.execute(select(Product).where(Product.sku == sku))
        return result.scalar_one_or_none()

    async def list_all(self) -> Sequence[Product]:
        stmt = (
            select(Product)
            .options(selectinload(Product.suppliers))
            .order_by(Product.id)
        )
        result = await self._session.execute(stmt)
        return result.scalars().all()

    async def add(self, product: Product) -> Product:
        self._session.add(product)
        await self._session.flush()
        return product
