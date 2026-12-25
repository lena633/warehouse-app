from app.domain.exceptions.base import DomainException


class InsufficientStockError(DomainException):
    """Ошибка нехватки товара на складе (для возврата HTTP 409)."""

    def __init__(
        self,
        product_id: int,
        sku: str,
        requested: int,
        available: int,
    ) -> None:
        self.product_id = product_id
        self.sku = sku
        self.requested = requested
        self.available = available
        super().__init__(
            f"Недостатньо товару '{sku}' на складі: "
            f"запитано {requested}, доступно {available}"
        )


class StockItemNotFoundError(DomainException):
    def __init__(self, product_id: int) -> None:
        super().__init__(f"Складський залишок для товару #{product_id} не знайдено")
