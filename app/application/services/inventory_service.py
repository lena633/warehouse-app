from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.enums import MovementType
from app.infrastructure.database.models import Movement, StockItem


async def process_inventory(
    db: AsyncSession,
    items: list[dict[str, int]],
) -> dict[str, list[dict[str, int]]]:
    discrepancies: list[dict[str, int]] = []

    for item in items:
        pid = item["product_id"]
        actual = item["actual_quantity"]

        result = await db.execute(
            select(StockItem).where(StockItem.product_id == pid).with_for_update()
        )
        stock = result.scalar_one_or_none()

        if not stock:
            raise HTTPException(
                status_code=404,
                detail=f"Остаток для товара ID={pid} не найден",
            )

        delta = actual - stock.quantity

        if delta != 0:
            stock.quantity = actual

            db.add(
                Movement(
                    product_id=pid,
                    type=MovementType.WRITEOFF,
                    quantity_delta=delta,
                    reason=f"Инвентаризация (расхождение: {delta:+d})",
                )
            )

            discrepancies.append(
                {
                    "product_id": pid,
                    "delta": delta,
                    "new_quantity": actual,
                }
            )

    await db.commit()

    return {"adjusted_items": discrepancies}
