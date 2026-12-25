from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.application.services.inventory_service import process_inventory
from app.domain.enums.user_role import UserRole
from app.infrastructure.database.connection import get_db
from app.infrastructure.database.models import Product, StockItem
from app.interfaces.api.dependencies import require_role
from app.interfaces.api.schemas.schemas import InventoryCreate

router = APIRouter(prefix="/api/v1", tags=["Склад и инвентаризация"])


@router.post(
    "/inventory",
    dependencies=[Depends(require_role([UserRole.STOREKEEPER]))],
)
async def run_inventory(
    payload: InventoryCreate,
    db: AsyncSession = Depends(get_db),
) -> dict[str, list[dict[str, int]]]:
    items_dict = [item.model_dump() for item in payload.items]
    return await process_inventory(db, items_dict)


@router.get("/stock")
async def get_stock(
    low: bool = False,
    search: str | None = None,
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
) -> list[dict[str, Any]]:
    stmt = select(Product, StockItem).join(
        StockItem,
        Product.id == StockItem.product_id,
    )

    if low:
        stmt = stmt.where(StockItem.quantity <= Product.min_stock)

    if search:
        search_value = f"%{search.strip()}%"
        stmt = stmt.where(
            Product.name.ilike(search_value) | Product.sku.ilike(search_value)
        )

    stmt = stmt.order_by(Product.id).offset((page - 1) * size).limit(size)

    result = await db.execute(stmt)
    rows = result.all()

    return [
        {
            "product_id": product.id,
            "sku": product.sku,
            "name": product.name,
            "category": product.category,
            "quantity": stock.quantity,
            "min_stock": product.min_stock,
        }
        for product, stock in rows
    ]
