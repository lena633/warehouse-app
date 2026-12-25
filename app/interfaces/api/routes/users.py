from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domain.enums.user_role import UserRole
from app.infrastructure.database.connection import get_db
from app.infrastructure.database.models import User
from app.interfaces.api.dependencies import require_role
from app.interfaces.api.schemas.schemas import UserCreate

router = APIRouter(prefix="/api/v1/users", tags=["Користувачі"])


@router.get(
    "",
    dependencies=[Depends(require_role([UserRole.ADMIN]))],
)
async def list_users(
    db: AsyncSession = Depends(get_db),
) -> list[dict[str, Any]]:
    result = await db.execute(select(User).order_by(User.id))
    users = result.scalars().all()

    return [
        {
            "id": user.id,
            "username": user.username,
            "role": user.role.value,
        }
        for user in users
    ]


@router.post(
    "",
    dependencies=[Depends(require_role([UserRole.ADMIN]))],
)
async def create_user(
    payload: UserCreate,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    existing = await db.execute(select(User).where(User.username == payload.username))

    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=409,
            detail="Користувач із таким іменем уже існує",
        )

    user = User(
        username=payload.username,
        role=payload.role,
    )

    db.add(user)
    await db.commit()
    await db.refresh(user)

    return {
        "id": user.id,
        "username": user.username,
        "role": user.role.value,
    }
