from collections.abc import Awaitable, Callable

from fastapi import Header, HTTPException

from app.domain.enums import UserRole


def require_role(
    allowed_roles: list[UserRole],
) -> Callable[..., Awaitable[UserRole]]:
    async def role_checker(
        x_user_role: str = Header(
            ...,
            description="seller, storekeeper или admin",
        ),
    ) -> UserRole:
        try:
            role = UserRole(x_user_role.lower())
        except ValueError:
            raise HTTPException(
                status_code=403,
                detail="Неизвестная роль пользователя",
            ) from None

        if role not in allowed_roles:
            raise HTTPException(
                status_code=403,
                detail="Недостаточно прав для выполнения операции",
            )

        return role

    return role_checker
