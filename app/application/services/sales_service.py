from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.enums import MovementType
from app.infrastructure.database.models import (
    Movement,
    Product,
    Sale,
    SaleItem,
    StockItem,
)


async def process_sale(
    db: AsyncSession,
    items: list[dict[str, int]],
    idempotency_key: str,
) -> dict[str, object]:
    existing = await db.execute(
        select(Sale).where(Sale.idempotency_key == idempotency_key)
    )
    sale_record = existing.scalar_one_or_none()

    if sale_record:
        return {
            "sale_id": sale_record.id,
            "status": "already_processed",
            "total": float(sale_record.total_amount),
        }

    sorted_items = sorted(items, key=lambda item: item["product_id"])
    product_ids = [item["product_id"] for item in sorted_items]

    stmt = (
        select(StockItem, Product)
        .join(Product, StockItem.product_id == Product.id)
        .where(StockItem.product_id.in_(product_ids))
        .with_for_update()
    )

    result = await db.execute(stmt)
    stock_map = {stock.product_id: (stock, product) for stock, product in result.all()}

    total_amount = 0.0
    sale_items_to_create: list[SaleItem] = []
    movements_to_create: list[Movement] = []

    for item in sorted_items:
        pid = item["product_id"]
        req_qty = item["quantity"]

        if pid not in stock_map:
            raise HTTPException(
                status_code=404,
                detail=f"Товар ID={pid} не знайдено",
            )

        stock, product = stock_map[pid]

        if stock.quantity < req_qty:
            raise HTTPException(
                status_code=409,
                detail={
                    "message": f"Недостатньо товару '{product.name}'",
                    "product_id": pid,
                    "requested": req_qty,
                    "available": stock.quantity,
                },
            )

        stock.quantity -= req_qty
        total_amount += float(product.sale_price) * req_qty

        sale_items_to_create.append(
            SaleItem(
                product_id=pid,
                quantity=req_qty,
                price_at_sale=product.sale_price,
                cost_at_sale=product.purchase_price,
            )
        )

        movements_to_create.append(
            Movement(
                product_id=pid,
                type=MovementType.SALE,
                quantity_delta=-req_qty,
                reason=f"Продаж (ключ: {idempotency_key})",
            )
        )

    new_sale = Sale(
        idempotency_key=idempotency_key,
        total_amount=total_amount,
        items=sale_items_to_create,
    )

    db.add(new_sale)
    db.add_all(movements_to_create)

    await db.commit()
    await db.refresh(new_sale)

    return {
        "sale_id": new_sale.id,
        "status": "created",
        "total": float(new_sale.total_amount),
    }
