from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.infrastructure.database.models import (
    Product,
    Sale,
    SaleItem,
    StockItem,
)


def _to_naive_utc(dt: datetime) -> datetime:
    if dt.tzinfo is not None:
        return dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt


async def get_analytics_summary(
    db: AsyncSession,
    from_date: datetime | None = None,
    to_date: datetime | None = None,
) -> dict[str, object]:
    sales_stmt = (
        select(
            func.coalesce(
                func.sum(SaleItem.quantity * SaleItem.price_at_sale), 0.0
            ).label("revenue"),
            func.coalesce(
                func.sum(
                    SaleItem.quantity * (SaleItem.price_at_sale - SaleItem.cost_at_sale)
                ),
                0.0,
            ).label("margin"),
        )
        .select_from(SaleItem)
        .join(Sale, SaleItem.sale_id == Sale.id)
    )

    if from_date:
        sales_stmt = sales_stmt.where(Sale.created_at >= _to_naive_utc(from_date))
    if to_date:
        sales_stmt = sales_stmt.where(Sale.created_at <= _to_naive_utc(to_date))

    sales_row = (await db.execute(sales_stmt)).one()

    low_stmt = (
        select(func.count(StockItem.id))
        .select_from(StockItem)
        .join(Product, StockItem.product_id == Product.id)
        .where(StockItem.quantity < Product.min_stock)
    )
    low_count = (await db.execute(low_stmt)).scalar_one()

    val_stmt = (
        select(
            func.coalesce(func.sum(StockItem.quantity * Product.purchase_price), 0.0)
        )
        .select_from(StockItem)
        .join(Product, StockItem.product_id == Product.id)
    )
    inventory_value = (await db.execute(val_stmt)).scalar_one()

    cat_stock_stmt = (
        select(
            Product.category.label("category"),
            func.coalesce(func.sum(StockItem.quantity), 0).label("stock_qty"),
        )
        .select_from(Product)
        .outerjoin(StockItem, StockItem.product_id == Product.id)
        .group_by(Product.category)
        .order_by(Product.category)
    )
    cat_rows = (await db.execute(cat_stock_stmt)).all()

    cat_sales_stmt = (
        select(
            Product.category.label("category"),
            func.coalesce(func.sum(SaleItem.quantity), 0).label("sold_qty"),
        )
        .select_from(SaleItem)
        .join(Product, SaleItem.product_id == Product.id)
        .join(Sale, SaleItem.sale_id == Sale.id)
        .group_by(Product.category)
    )
    if from_date:
        cat_sales_stmt = cat_sales_stmt.where(
            Sale.created_at >= _to_naive_utc(from_date)
        )
    if to_date:
        cat_sales_stmt = cat_sales_stmt.where(Sale.created_at <= _to_naive_utc(to_date))
    sales_by_cat = {
        row.category: int(row.sold_qty)
        for row in (await db.execute(cat_sales_stmt)).all()
    }

    turnover_list: list[dict[str, object]] = []
    for row in cat_rows:
        curr_stock = int(row.stock_qty)
        sold_qty = sales_by_cat.get(row.category, 0)
        ratio = round(sold_qty / curr_stock, 2) if curr_stock > 0 else float(sold_qty)
        turnover_list.append(
            {
                "category": row.category or "Без категорії",
                "sold_qty": sold_qty,
                "current_stock": curr_stock,
                "turnover_ratio": ratio,
            }
        )

    rev = round(float(sales_row.revenue), 2)
    prof = round(float(sales_row.margin), 2)

    return {
        "revenue": rev,
        "profit": prof,
        "total_revenue": rev,
        "total_margin": prof,
        "low_stock_count": int(low_count),
        "total_inventory_value": round(float(inventory_value), 2),
        "turnover_by_category": turnover_list,
    }
