from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.application.services.sales_service import process_sale
from app.domain.enums.user_role import UserRole
from app.infrastructure.database.connection import get_db
from app.interfaces.api.dependencies import require_role
from app.interfaces.api.schemas.schemas import SaleCreate

router = APIRouter(prefix="/api/v1/sales", tags=["Продажи"])


@router.post(
    "",
    dependencies=[Depends(require_role([UserRole.SELLER]))],
)
async def create_sale(
    payload: SaleCreate,
    db: AsyncSession = Depends(get_db),
) -> dict[str, object]:
    items_dict = [item.model_dump() for item in payload.items]

    return await process_sale(
        db,
        items_dict,
        payload.idempotency_key,
    )
