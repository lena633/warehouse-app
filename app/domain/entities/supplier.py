from dataclasses import dataclass


@dataclass
class SupplierEntity:
    name: str
    id: int | None = None
