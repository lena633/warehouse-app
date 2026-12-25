from dataclasses import dataclass, field
from decimal import Decimal


@dataclass
class ProductEntity:
    sku: str
    name: str
    category: str
    purchase_price: Decimal
    sale_price: Decimal
    min_stock: int = 0
    id: int | None = None
    supplier_ids: list[int] = field(default_factory=list)
