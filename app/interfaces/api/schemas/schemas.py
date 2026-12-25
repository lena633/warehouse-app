from pydantic import BaseModel, Field

from app.domain.enums import UserRole


class UserCreate(BaseModel):
    username: str = Field(..., min_length=2, max_length=50)
    role: UserRole


class ProductCreate(BaseModel):
    sku: str = Field(..., min_length=1, max_length=100)
    name: str = Field(..., min_length=1, max_length=255)
    category: str = Field(default="Общая", max_length=100)
    purchase_price: float = Field(default=0, ge=0)
    sale_price: float = Field(..., gt=0)
    min_stock: int = Field(default=5, ge=0)
    initial_stock: int = Field(default=0, ge=0)


class SupplierCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)


class ProductSupplierLink(BaseModel):
    product_id: int
    supplier_id: int
    supplier_sku: str | None = None
    purchase_price: float = Field(..., gt=0)


class ReceiptItemIn(BaseModel):
    product_id: int
    quantity: int = Field(..., gt=0)


class ReceiptCreate(BaseModel):
    supplier_id: int
    items: list[ReceiptItemIn]


class SaleItemIn(BaseModel):
    product_id: int
    quantity: int = Field(..., gt=0)


class SaleCreate(BaseModel):
    items: list[SaleItemIn]
    idempotency_key: str = Field(..., min_length=1)


class InventoryItemIn(BaseModel):
    product_id: int
    actual_quantity: int = Field(..., ge=0)


class InventoryCreate(BaseModel):
    items: list[InventoryItemIn]
