from dataclasses import dataclass
from datetime import datetime

from app.domain.enums.movement_type import MovementType


@dataclass
class MovementEntity:
    product_id: int
    type: MovementType
    quantity_delta: int
    reason: str
    id: int | None = None
    created_at: datetime | None = None
