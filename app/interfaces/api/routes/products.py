from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.enums import MovementType, UserRole
from app.infrastructure.database.connection import get_db
from app.infrastructure.database.models import (
    Movement,
    Product,
    ProductSupplier,
    StockItem,
    Supplier,
)
from app.interfaces.api.dependencies import require_role
from app.interfaces.api.schemas.schemas import (
    ProductCreate,
    ProductSupplierLink,
)

router = APIRouter(prefix="/api/v1/products", tags=["Товари"])


def _to_naive_utc(dt: datetime) -> datetime:
    if dt.tzinfo is not None:
        return dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt


@router.get("")
async def list_products(
    db: AsyncSession = Depends(get_db),
) -> list[dict[str, object]]:
    result = await db.execute(select(Product).order_by(Product.id))
    products = result.scalars().all()
    return [
        {
            "id": p.id,
            "sku": p.sku,
            "name": p.name,
            "category": p.category,
            "purchase_price": float(p.purchase_price),
            "sale_price": float(p.sale_price),
            "min_stock": p.min_stock,
        }
        for p in products
    ]


@router.post(
    "",
    dependencies=[Depends(require_role([UserRole.ADMIN]))],
)
async def create_product(
    payload: ProductCreate,
    db: AsyncSession = Depends(get_db),
) -> dict[str, object]:
    existing = await db.execute(select(Product).where(Product.sku == payload.sku))
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=400,
            detail=f"Товар з артикулом '{payload.sku}' вже існує",
        )

    product = Product(
        sku=payload.sku,
        name=payload.name,
        category=payload.category,
        purchase_price=payload.purchase_price,
        sale_price=payload.sale_price,
        min_stock=payload.min_stock,
    )
    db.add(product)
    await db.flush()

    stock = StockItem(
        product_id=product.id,
        quantity=payload.initial_stock,
    )
    db.add(stock)

    if payload.initial_stock > 0:
        db.add(
            Movement(
                product_id=product.id,
                type=MovementType.RECEIPT,
                quantity_delta=payload.initial_stock,
                reason="Початковий залишок при створенні товару",
            )
        )

    await db.commit()
    await db.refresh(product)
    return {
        "id": product.id,
        "sku": product.sku,
        "name": product.name,
        "category": product.category,
        "purchase_price": float(product.purchase_price),
        "sale_price": float(product.sale_price),
        "min_stock": product.min_stock,
    }


@router.post(
    "/link-supplier",
    dependencies=[Depends(require_role([UserRole.ADMIN]))],
)
async def link_supplier_to_product(
    payload: ProductSupplierLink,
    db: AsyncSession = Depends(get_db),
) -> dict[str, object]:
    prod = await db.get(Product, payload.product_id)
    if not prod:
        raise HTTPException(status_code=404, detail="Товар не знайдено")

    sup = await db.get(Supplier, payload.supplier_id)
    if not sup:
        raise HTTPException(status_code=404, detail="Постачальника не знайдено")

    existing = await db.execute(
        select(ProductSupplier).where(
            ProductSupplier.product_id == payload.product_id,
            ProductSupplier.supplier_id == payload.supplier_id,
        )
    )
    link = existing.scalar_one_or_none()
    if link:
        link.supplier_sku = payload.supplier_sku
        link.purchase_price = payload.purchase_price
    else:
        db.add(
            ProductSupplier(
                product_id=payload.product_id,
                supplier_id=payload.supplier_id,
                supplier_sku=payload.supplier_sku,
                purchase_price=payload.purchase_price,
            )
        )

    await db.commit()
    return {"status": "linked"}


@router.get("/{product_id}/movements")
async def get_product_movements(
    product_id: int,
    from_date: datetime | None = Query(default=None, alias="from"),
    to_date: datetime | None = Query(default=None, alias="to"),
    db: AsyncSession = Depends(get_db),
) -> list[dict[str, object]]:
    product = await db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Товар не знайдено")

    stmt = select(Movement).where(Movement.product_id == product_id)

    if from_date:
        stmt = stmt.where(Movement.created_at >= _to_naive_utc(from_date))
    if to_date:
        stmt = stmt.where(Movement.created_at <= _to_naive_utc(to_date))

    stmt = stmt.order_by(Movement.created_at.desc(), Movement.id.desc())
    result = await db.execute(stmt)
    movements = result.scalars().all()

    return [
        {
            "id": m.id,
            "product_id": m.product_id,
            "type": m.type.value,
            "quantity_delta": m.quantity_delta,
            "reason": m.reason,
            "created_at": m.created_at.isoformat() if m.created_at else None,
        }
        for m in movements
    ]
