from typing import Any

from fastapi import HTTPException

from app.application.ports.import_provider import AbstractImportProvider
from app.infrastructure.external.csv_importer import CsvPriceImporter
from app.infrastructure.external.excel_importer import ExcelPriceImporter


class PriceListImportClient(AbstractImportProvider):
    """Единый клиент для чтения прайс-листов CSV и XLSX."""

    def __init__(self) -> None:
        self._csv_importer = CsvPriceImporter()
        self._excel_importer = ExcelPriceImporter()

    def parse(self, filename: str, content: bytes) -> list[dict[str, Any]]:
        lower_name = filename.lower()
        try:
            if lower_name.endswith(".csv"):
                return self._csv_importer.parse(content)
            if lower_name.endswith((".xlsx", ".xls")):
                return self._excel_importer.parse(content)
        except Exception as exc:
            raise HTTPException(
                status_code=400,
                detail=f"Помилка читання файлу прайс-листа: {exc}",
            ) from exc

        raise HTTPException(
            status_code=400,
            detail="Підтримуються лише файли форматів CSV та XLSX",
        )
