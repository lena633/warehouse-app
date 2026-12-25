from app.domain.exceptions.base import DomainException


class ProductNotFoundError(DomainException):
    def __init__(self, identifier: int | str) -> None:
        super().__init__(f"Товар '{identifier}' не знайдено")


class DuplicateProductSkuError(DomainException):
    def __init__(self, sku: str) -> None:
        super().__init__(f"Товар з артикулом '{sku}' уже існує")


class SupplierNotFoundError(DomainException):
    def __init__(self, supplier_id: int) -> None:
        super().__init__(f"Постачальника #{supplier_id} не знайдено")
