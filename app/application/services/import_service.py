import io
from decimal import Decimal
from typing import Any

import pandas as pd
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.infrastructure.database.models import Product

COLUMN_ALIASES: dict[str, set[str]] = {
    "sku": {
        "sku",
        "артикул",
        "код",
        "article",
        "product_code",
    },
    "price": {
        "price",
        "sale_price",
        "cost",
        "цена",
        "ціна",
        "стоимость",
        "вартість",
        "розничная цена",
        "роздрібна ціна",
    },
}


def _detect_columns(columns: list[str]) -> dict[str, str]:
    mapping: dict[str, str] = {}

    for col in columns:
        clean_col = str(col).strip().lower()

        for target, aliases in COLUMN_ALIASES.items():
            if clean_col in aliases:
                mapping[target] = col

    return mapping


async def import_pricelist(
    db: AsyncSession,
    filename: str,
    content: bytes,
) -> dict[str, int]:
    if filename.endswith(".csv"):
        df = pd.read_csv(io.BytesIO(content))
    elif filename.endswith((".xlsx", ".xls")):
        df = pd.read_excel(io.BytesIO(content))
    else:
        raise HTTPException(
            status_code=400,
            detail="Поддерживаются только CSV и XLSX",
        )

    col_map = _detect_columns([str(column) for column in df.columns.tolist()])

    if "sku" not in col_map or "price" not in col_map:
        raise HTTPException(
            status_code=400,
            detail="Не найдены колонки артикула или цены",
        )

    updated = 0
    unrecognized = 0

    for _, row in df.iterrows():
        raw_sku: Any = row.get(col_map["sku"])
        raw_price: Any = row.get(col_map["price"])

        if pd.isna(raw_sku) or pd.isna(raw_price):
            unrecognized += 1
            continue

        try:
            sku_str = str(raw_sku).strip()
            price_val = Decimal(str(raw_price).strip().replace(",", "."))

            if price_val < 0:
                unrecognized += 1
                continue
        except Exception:
            unrecognized += 1
            continue

        result = await db.execute(select(Product).where(Product.sku == sku_str))
        product = result.scalar_one_or_none()

        if product:
            product.sale_price = float(price_val)
            updated += 1
        else:
            unrecognized += 1

    await db.commit()

    return {
        "total_rows": len(df),
        "updated_products": updated,
        "unrecognized_rows": unrecognized,
    }
