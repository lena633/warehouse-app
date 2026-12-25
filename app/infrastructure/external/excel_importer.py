import io
from typing import Any

import pandas as pd


class ExcelPriceImporter:
    """Парсер прайс-листов поставщиков в формате XLSX/XLS."""

    def parse(self, content: bytes) -> list[dict[str, Any]]:
        df = pd.read_excel(io.BytesIO(content))
        return [
            {str(k): v for k, v in row.items()} for row in df.to_dict(orient="records")
        ]
