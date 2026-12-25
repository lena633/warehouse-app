import asyncio
import io
import uuid

import pandas as pd
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

from app.infrastructure.database.connection import AsyncSessionLocal, engine
from app.infrastructure.database.models import Base, Product, StockItem, Supplier
from app.main import app


@pytest_asyncio.fixture(autouse=True)
async def prepare_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as session:
        sup = Supplier(id=1, name="Тест Поставщик")
        p = Product(
            id=1,
            sku="ART-001",
            name="Кофе в зернах",
            category="Напитки",
            purchase_price=200,
            sale_price=350,
            min_stock=3,
        )
        s = StockItem(product_id=1, quantity=5)
        session.add_all([sup, p, s])
        await session.commit()
    yield


@pytest.mark.asyncio
async def test_full_workflow_and_acceptance_criteria():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res_409 = await client.post(
            "/api/v1/sales",
            json={
                "items": [{"product_id": 1, "quantity": 10}],
                "idempotency_key": "key-over",
            },
            headers={"X-User-Role": "seller"},
        )
        assert res_409.status_code == 409
        assert res_409.json()["detail"]["available"] == 5

        # 2) Критерий 3: Идемпотентность
        res_idem_1 = await client.post(
            "/api/v1/sales",
            json={
                "items": [{"product_id": 1, "quantity": 2}],
                "idempotency_key": "key-same",
            },
            headers={"X-User-Role": "seller"},
        )
        res_idem_2 = await client.post(
            "/api/v1/sales",
            json={
                "items": [{"product_id": 1, "quantity": 2}],
                "idempotency_key": "key-same",
            },
            headers={"X-User-Role": "seller"},
        )
        assert res_idem_1.status_code == 200
        assert res_idem_2.json()["status"] == "already_processed"

        # 3) Критерий 2: 10 одновременных продаж по 1 шт. при остатке 3 шт.
        async def buy_one():
            return await client.post(
                "/api/v1/sales",
                json={
                    "items": [{"product_id": 1, "quantity": 1}],
                    "idempotency_key": str(uuid.uuid4()),
                },
                headers={"X-User-Role": "seller"},
            )

        results = await asyncio.gather(*(buy_one() for _ in range(10)))
        codes = [r.status_code for r in results]
        assert codes.count(200) == 3
        assert codes.count(409) == 7

        # 4) Критерий 4: Импорт CSV и XLSX с нераспознанными строками
        csv_data = (
            "артикул,цена\nART-001,400\nUNKNOWN-999,150\nBAD-ROW,not_a_price\n".encode()
        )
        res_csv = await client.post(
            "/api/v1/imports/pricelist",
            files={"file": ("price.csv", csv_data, "text/csv")},
            headers={"X-User-Role": "admin"},
        )
        assert res_csv.status_code == 200
        assert res_csv.json()["updated_products"] == 1
        assert res_csv.json()["unrecognized_rows"] == 2

        # Проверка XLSX с другим набором колонок (sku, cost)
        xlsx_buf = io.BytesIO()
        df_xlsx = pd.DataFrame(
            [{"sku": "ART-001", "cost": 420}, {"sku": "NO-SUCH-SKU", "cost": 100}]
        )
        df_xlsx.to_excel(xlsx_buf, index=False)
        res_xlsx = await client.post(
            "/api/v1/imports/pricelist",
            files={
                "file": (
                    "price.xlsx",
                    xlsx_buf.getvalue(),
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                )
            },
            headers={"X-User-Role": "admin"},
        )
        assert res_xlsx.status_code == 200
        assert res_xlsx.json()["updated_products"] == 1
        assert res_xlsx.json()["unrecognized_rows"] == 1

        # 5) Приемка и инвентаризация (Кладовщик)
        await client.post(
            "/api/v1/receipts",
            json={"supplier_id": 1, "items": [{"product_id": 1, "quantity": 10}]},
            headers={"X-User-Role": "storekeeper"},
        )
        res_inv = await client.post(
            "/api/v1/inventory",
            json={"items": [{"product_id": 1, "actual_quantity": 8}]},
            headers={"X-User-Role": "storekeeper"},
        )
        assert res_inv.json()["adjusted_items"][0]["delta"] == -2

        # 6) Проверка аналитики (Администратор)
        res_analytics = await client.get(
            "/api/v1/analytics", headers={"X-User-Role": "admin"}
        )
        assert res_analytics.status_code == 200
        assert res_analytics.json()["revenue"] == 1750.0  # 5 проданных единиц * 350
