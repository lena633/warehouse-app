import io
from typing import Any

import pandas as pd


class CsvPriceImporter:
    """Парсер прайс-листов поставщиков в формате CSV."""

    def parse(self, content: bytes) -> list[dict[str, Any]]:
        for encoding in ("utf-8-sig", "utf-8", "cp1251"):
            try:
                text = content.decode(encoding)
                break
            except UnicodeDecodeError:
                continue
        else:
            raise ValueError("Не вдалося визначити кодування CSV-файлу")

        df = pd.read_csv(io.StringIO(text), sep=None, engine="python")
        return [
            {str(k): v for k, v in row.items()} for row in df.to_dict(orient="records")
        ]
