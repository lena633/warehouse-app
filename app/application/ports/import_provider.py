from abc import ABC, abstractmethod
from typing import Any


class AbstractImportProvider(ABC):
    @abstractmethod
    def parse(self, filename: str, content: bytes) -> list[dict[str, Any]]:
        """Возвращает список строк из прайс-листа в виде словарей."""
        raise NotImplementedError
