import enum


class UserRole(str, enum.Enum):
    SELLER = "seller"
    STOREKEEPER = "storekeeper"
    ADMIN = "admin"
