import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app

ADMIN_HEADERS = {"X-User-Role": "admin"}
STOREKEEPER_HEADERS = {"X-User-Role": "storekeeper"}


@pytest.mark.asyncio
async def test_receipt_inventory_and_movements_history() -> None:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Создаём поставщика и товар
        sup = await client.post(
            "/api/v1/suppliers",
            json={"name": "Постачальник Склад-Сервіс"},
            headers=ADMIN_HEADERS,
        )
        supplier_id = sup.json()["id"]

        prod = await client.post(
            "/api/v1/products",
            json={
                "sku": "INV-SKU-202",
                "name": "Миша бездротова",
                "category": "Периферія",
                "purchase_price": 300.0,
                "sale_price": 550.0,
                "min_stock": 5,
                "initial_stock": 10,
            },
            headers=ADMIN_HEADERS,
        )
        product_id = prod.json()["id"]

        # 1. Приёмка +15 шт. (итого должно стать 25)
        receipt = await client.post(
            "/api/v1/receipts",
            json={
                "supplier_id": supplier_id,
                "items": [{"product_id": product_id, "quantity": 15}],
            },
            headers=STOREKEEPER_HEADERS,
        )
        assert receipt.status_code == 200

        # 2. Инвентаризация: фактический остаток 22 шт. (недостача -3 шт.)
        inv = await client.post(
            "/api/v1/inventory",
            json={
                "items": [{"product_id": product_id, "actual_quantity": 22}],
            },
            headers=STOREKEEPER_HEADERS,
        )
        assert inv.status_code == 200

        # 3. Проверяем историю движений товара
        mov_resp = await client.get(f"/api/v1/products/{product_id}/movements")
        assert mov_resp.status_code == 200
        movements = mov_resp.json()
        assert len(movements) >= 2
        deltas = [m["quantity_delta"] for m in movements]
        assert 15 in deltas
        assert -3 in deltas
