from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.enums.movement_type import MovementType
from app.domain.enums.user_role import UserRole
from app.infrastructure.database.connection import get_db
from app.infrastructure.database.models import Movement, StockItem, Supplier
from app.interfaces.api.dependencies import require_role
from app.interfaces.api.schemas.schemas import ReceiptCreate

router = APIRouter(prefix="/api/v1/receipts", tags=["Приймання товарів"])


@router.post(
    "",
    dependencies=[Depends(require_role([UserRole.STOREKEEPER]))],
)
async def create_receipt(
    payload: ReceiptCreate,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    if not payload.items:
        raise HTTPException(
            status_code=400,
            detail="Приймання повинно містити хоча б один товар",
        )

    supplier = await db.get(Supplier, payload.supplier_id)
    if supplier is None:
        raise HTTPException(status_code=404, detail="Постачальника не знайдено")

    product_ids = sorted({item.product_id for item in payload.items})

    result = await db.execute(
        select(StockItem)
        .where(StockItem.product_id.in_(product_ids))
        .order_by(StockItem.product_id)
        .with_for_update()
    )

    stocks = result.scalars().all()
    stocks_by_product_id = {stock.product_id: stock for stock in stocks}

    missing_ids = [
        product_id
        for product_id in product_ids
        if product_id not in stocks_by_product_id
    ]

    if missing_ids:
        raise HTTPException(
            status_code=404,
            detail={
                "message": "Для деяких товарів не знайдено складські залишки",
                "product_ids": missing_ids,
            },
        )

    for item in payload.items:
        stock = stocks_by_product_id[item.product_id]
        stock.quantity += item.quantity

        db.add(
            Movement(
                product_id=item.product_id,
                type=MovementType.RECEIPT,
                quantity_delta=item.quantity,
                reason=f"Приймання від постачальника #{supplier.id}",
            )
        )

    await db.commit()

    return {
        "status": "receipt_completed",
        "supplier_id": supplier.id,
        "supplier_name": supplier.name,
        "items_count": len(payload.items),
    }
