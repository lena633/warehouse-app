from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.application.services.import_service import import_pricelist
from app.domain.enums.user_role import UserRole
from app.infrastructure.database.connection import get_db
from app.interfaces.api.dependencies import require_role

router = APIRouter(prefix="/api/v1/imports", tags=["Імпорт прайсів"])


@router.post(
    "/pricelist",
    dependencies=[Depends(require_role([UserRole.ADMIN]))],
)
async def upload_pricelist(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
) -> dict[str, int]:
    if not file.filename:
        raise HTTPException(status_code=400, detail="Не вказано назву файлу")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Завантажений файл порожній")

    return await import_pricelist(
        db,
        file.filename,
        content,
    )
