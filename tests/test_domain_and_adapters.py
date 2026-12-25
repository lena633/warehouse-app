import io
from decimal import Decimal

import pandas as pd
import pytest

from app.domain.entities.movement import MovementEntity
from app.domain.entities.product import ProductEntity
from app.domain.entities.sale import SaleEntity, SaleItemEntity
from app.domain.entities.stock import StockItemEntity
from app.domain.entities.supplier import SupplierEntity
from app.domain.enums.movement_type import MovementType
from app.domain.exceptions.product import (
    DuplicateProductSkuError,
    ProductNotFoundError,
    SupplierNotFoundError,
)
from app.domain.exceptions.sale import (
    DuplicateSaleIdempotencyError,
    EmptySaleError,
)
from app.domain.exceptions.stock import (
    InsufficientStockError,
    StockItemNotFoundError,
)
from app.infrastructure.database.connection import AsyncSessionLocal
from app.infrastructure.database.repositories.product_repository import (
    SqlAlchemyProductRepository,
)
from app.infrastructure.database.repositories.sales_repository import (
    SqlAlchemySalesRepository,
)
from app.infrastructure.database.repositories.stock_repository import (
    SqlAlchemyStockRepository,
)
from app.infrastructure.database.repositories.supplier_repository import (
    SqlAlchemySupplierRepository,
)
from app.infrastructure.external.import_client import PriceListImportClient


def test_domain_entities_and_exceptions() -> None:
    stock = StockItemEntity(product_id=1, quantity=5)
    stock.increase(3)
    assert stock.quantity == 8
    stock.decrease(4, sku="ART-101")
    assert stock.quantity == 4

    with pytest.raises(InsufficientStockError):
        stock.decrease(10, sku="ART-101")

    _ = ProductEntity(
        sku="A1",
        name="Test",
        category="Cat",
        purchase_price=Decimal("10"),
        sale_price=Decimal("20"),
    )
    _ = SupplierEntity(name="Sup")
    _ = MovementEntity(
        product_id=1,
        type=MovementType.RECEIPT,
        quantity_delta=5,
        reason="Test",
    )
    _ = SaleEntity(
        idempotency_key="k1",
        items=[SaleItemEntity(product_id=1, quantity=1, unit_price=Decimal("20"))],
    )

    assert "ART-101" in str(ProductNotFoundError("ART-101"))
    assert "ART-101" in str(DuplicateProductSkuError("ART-101"))
    assert "1" in str(SupplierNotFoundError(1))
    assert "1" in str(StockItemNotFoundError(1))
    assert "чек продажу" in str(EmptySaleError()).lower()
    assert "k1" in str(DuplicateSaleIdempotencyError("k1"))


def test_external_price_list_import_client() -> None:
    client = PriceListImportClient()
    csv_rows = client.parse("prices.csv", b"sku;price\nART-101;550\n")
    assert len(csv_rows) == 1
    assert csv_rows[0]["sku"] == "ART-101"

    buf = io.BytesIO()
    pd.DataFrame([{"sku": "ART-102", "price": 175}]).to_excel(buf, index=False)
    xlsx_rows = client.parse("prices.xlsx", buf.getvalue())
    assert len(xlsx_rows) == 1
    assert xlsx_rows[0]["sku"] == "ART-102"


@pytest.mark.asyncio
async def test_sqlalchemy_repositories_direct() -> None:
    async with AsyncSessionLocal() as session:
        prod_repo = SqlAlchemyProductRepository(session)
        sup_repo = SqlAlchemySupplierRepository(session)
        stock_repo = SqlAlchemyStockRepository(session)
        sales_repo = SqlAlchemySalesRepository(session)

        products = await prod_repo.list_all()
        assert len(products) >= 3
        found = await prod_repo.get_by_sku("ART-101")
        assert found is not None
        assert await prod_repo.get_by_id(found.id) is not None

        suppliers = await sup_repo.list_all()
        assert len(suppliers) >= 1
        assert await sup_repo.get_by_id(suppliers[0].id) is not None

        locked = await stock_repo.get_by_product_ids_for_update([found.id])
        assert found.id in locked
        assert await sales_repo.get_by_idempotency_key("non-existent") is None
