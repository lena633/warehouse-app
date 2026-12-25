from dataclasses import dataclass, field
from datetime import datetime
from decimal import Decimal


@dataclass
class SaleItemEntity:
    product_id: int
    quantity: int
    unit_price: Decimal
    id: int | None = None


@dataclass
class SaleEntity:
    idempotency_key: str
    items: list[SaleItemEntity] = field(default_factory=list)
    total_amount: Decimal = Decimal("0.00")
    id: int | None = None
    created_at: datetime | None = None
