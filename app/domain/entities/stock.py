from dataclasses import dataclass

from app.domain.exceptions.stock import InsufficientStockError


@dataclass
class StockItemEntity:
    product_id: int
    quantity: int
    id: int | None = None

    def decrease(self, amount: int, sku: str = "") -> None:
        if amount > self.quantity:
            raise InsufficientStockError(
                product_id=self.product_id,
                sku=sku or str(self.product_id),
                requested=amount,
                available=self.quantity,
            )
        self.quantity -= amount

    def increase(self, amount: int) -> None:
        self.quantity += amount
