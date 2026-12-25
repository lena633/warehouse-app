from datetime import datetime
from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.application.services.analytics_service import get_analytics_summary
from app.domain.enums.user_role import UserRole
from app.infrastructure.database.connection import get_db
from app.interfaces.api.dependencies import require_role

router = APIRouter(prefix="/api/v1/analytics", tags=["Аналитика и отчёты"])


@router.get(
    "",
    dependencies=[Depends(require_role([UserRole.ADMIN]))],
)
async def get_analytics(
    from_date: datetime | None = Query(None, alias="from"),
    to_date: datetime | None = Query(None, alias="to"),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    return await get_analytics_summary(
        db,
        from_date,
        to_date,
    )
