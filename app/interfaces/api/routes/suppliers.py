from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.enums.user_role import UserRole
from app.infrastructure.database.connection import get_db
from app.infrastructure.database.models import Supplier
from app.interfaces.api.dependencies import require_role
from app.interfaces.api.schemas.schemas import SupplierCreate

router = APIRouter(prefix="/api/v1/suppliers", tags=["Постачальники"])


@router.get(
    "",
    dependencies=[Depends(require_role([UserRole.ADMIN, UserRole.STOREKEEPER]))],
)
async def list_suppliers(
    db: AsyncSession = Depends(get_db),
) -> list[dict[str, Any]]:
    result = await db.execute(select(Supplier).order_by(Supplier.id))
    suppliers = result.scalars().all()

    return [
        {
            "id": supplier.id,
            "name": supplier.name,
        }
        for supplier in suppliers
    ]


@router.post(
    "",
    dependencies=[Depends(require_role([UserRole.ADMIN]))],
)
async def create_supplier(
    payload: SupplierCreate,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    supplier = Supplier(name=payload.name)

    db.add(supplier)
    await db.commit()
    await db.refresh(supplier)

    return {
        "id": supplier.id,
        "name": supplier.name,
    }
