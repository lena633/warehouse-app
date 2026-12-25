import io

import pandas as pd
import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app

ADMIN_HEADERS = {"X-User-Role": "admin"}


@pytest.mark.asyncio
async def test_import_csv_and_xlsx_with_unrecognized_rows() -> None:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Создаём товар для обновления цены
        await client.post(
            "/api/v1/products",
            json={
                "sku": "IMP-SKU-303",
                "name": "Клавіатура механічна",
                "category": "Периферія",
                "purchase_price": 1000.0,
                "sale_price": 1500.0,
                "min_stock": 2,
                "initial_stock": 5,
            },
            headers=ADMIN_HEADERS,
        )

        # 1. Тест CSV с нестандартными названиями колонок ("Артикул", "Ціна")
        csv_content = (
            "Артикул,Ціна\n"
            "IMP-SKU-303,1650.50\n"
            "UNKNOWN-SKU-999,500.00\n"
            "IMP-SKU-303,-10\n"
        ).encode("utf-8")

        csv_resp = await client.post(
            "/api/v1/imports/pricelist",
            files={"file": ("price_supplier_1.csv", csv_content, "text/csv")},
            headers=ADMIN_HEADERS,
        )
        assert csv_resp.status_code == 200
        data_csv = csv_resp.json()
        assert data_csv["total_rows"] == 3
        assert data_csv["updated_products"] == 1
        assert data_csv["unrecognized_rows"] == 2

        # 2. Тест XLSX с английскими названиями колонок ("article", "sale_price")
        df = pd.DataFrame(
            [
                {"article": "IMP-SKU-303", "sale_price": 1799.0},
                {"article": "NON-EXISTENT", "sale_price": 120.0},
            ]
        )
        excel_buf = io.BytesIO()
        df.to_excel(excel_buf, index=False)
        excel_buf.seek(0)

        xlsx_resp = await client.post(
            "/api/v1/imports/pricelist",
            files={
                "file": (
                    "price_supplier_2.xlsx",
                    excel_buf.read(),
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                )
            },
            headers=ADMIN_HEADERS,
        )
        assert xlsx_resp.status_code == 200
        data_xlsx = xlsx_resp.json()
        assert data_xlsx["total_rows"] == 2
        assert data_xlsx["updated_products"] == 1
        assert data_xlsx["unrecognized_rows"] == 1
