from app.domain.exceptions.base import DomainException


class EmptySaleError(DomainException):
    def __init__(self) -> None:
        super().__init__("Чек продажу повинен містити хоча б одну позицію")


class DuplicateSaleIdempotencyError(DomainException):
    def __init__(self, idempotency_key: str) -> None:
        self.idempotency_key = idempotency_key
        super().__init__(
            f"Продаж із ключем ідемпотентності '{idempotency_key}' уже проведено"
        )
