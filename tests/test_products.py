import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app

ADMIN_HEADERS = {"X-User-Role": "admin"}


@pytest.mark.asyncio
async def test_create_product_and_link_multiple_suppliers() -> None:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Створюємо двох постачальників
        sup1 = await client.post(
            "/api/v1/suppliers",
            json={"name": "ТОВ Постачальник Альфа"},
            headers=ADMIN_HEADERS,
        )
        assert sup1.status_code == 200
        sup1_id = sup1.json()["id"]

        sup2 = await client.post(
            "/api/v1/suppliers",
            json={"name": "ФОП Постачальник Бета"},
            headers=ADMIN_HEADERS,
        )
        assert sup2.status_code == 200
        sup2_id = sup2.json()["id"]

        # 2. Створюємо товар із критичним залишком (low=true)
        prod_resp = await client.post(
            "/api/v1/products",
            json={
                "sku": "TEST-SKU-101",
                "name": "Кабель USB-C 2м",
                "category": "Аксесуари",
                "purchase_price": 80.0,
                "sale_price": 150.0,
                "min_stock": 10,
                "initial_stock": 3,
            },
            headers=ADMIN_HEADERS,
        )
        assert prod_resp.status_code == 200
        product_id = prod_resp.json()["id"]

        # 3. Прив'язуємо обох постачальників до товару
        link1 = await client.post(
            "/api/v1/products/link-supplier",
            json={
                "product_id": product_id,
                "supplier_id": sup1_id,
                "supplier_sku": "ALF-991",
                "purchase_price": 78.0,
            },
            headers=ADMIN_HEADERS,
        )
        assert link1.status_code == 200

        link2 = await client.post(
            "/api/v1/products/link-supplier",
            json={
                "product_id": product_id,
                "supplier_id": sup2_id,
                "supplier_sku": "BET-442",
                "purchase_price": 82.0,
            },
            headers=ADMIN_HEADERS,
        )
        assert link2.status_code == 200

        # 4. Перевіряємо фільтр критичних залишків low=true
        stock_resp = await client.get("/api/v1/stock?low=true&search=TEST-SKU-101")
        assert stock_resp.status_code == 200
        items = stock_resp.json()
        assert len(items) == 1
        assert items[0]["sku"] == "TEST-SKU-101"
        assert items[0]["quantity"] == 3
