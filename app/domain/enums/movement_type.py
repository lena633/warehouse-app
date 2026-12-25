import enum


class MovementType(str, enum.Enum):
    RECEIPT = "receipt"
    SALE = "sale"
    WRITEOFF = "writeoff"
