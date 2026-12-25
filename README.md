# StoreInventory — Система складського обліку невеликого магазину

Вебзастосунок для автоматизації складського обліку: управління довідниками товарів і постачальників, імпорт прайс-листів (CSV/XLSX), приймання товару, інвентаризація, транзакційні продажі з ідемпотентністю та бізнес-аналітика.

## Технологічний стек
- **Backend:** Python 3.12+, FastAPI, SQLAlchemy 2.0 (Async), Pydantic v2, Pandas, OpenPyXL
- **Database:** PostgreSQL 16
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS
- **Якість та CI/CD:** Pytest (покриття > 87%), Ruff, Mypy (`--strict`), GitHub Actions, Docker Compose

## Архітектура проєкту
- `app/domain/` — доменні сутності, переліки (`UserRole`, `MovementType`) та бізнес-винятки.
- `app/application/` — інтерфейси репозиторіїв (`ports`) та прикладні сервіси (`services`).
- `app/infrastructure/` — моделі БД, реалізації репозиторіїв, початкове наповнення (`seed.py`) та парсери прайсів (`external`).
- `app/interfaces/api/` — REST API ендпоїнти, Pydantic-схеми та перевірка ролей (`admin`, `storekeeper`, `seller`).
- `docs/adr/` — архітектурні рішення (ADR).

## Швидкий запуск однією командою (Docker)

1. Скопіюйте файл налаштувань:
   ```bash
   cp .env.example .env
   ```
2. Запустіть усі сервіси (PostgreSQL + Backend + Frontend):
   ```bash
   docker compose up -d --build
   ```
3. Після запуску сервіси доступні за адресами:
   - **Вебінтерфейс (Frontend):** http://localhost:5175
   - **Документація API (Swagger):** http://localhost:8002/docs
   - **Перевірка працездатності:** http://localhost:8002/health

## Перевірка якості коду та тестів
```bash
ruff check app tests
mypy --strict app
pytest -v --cov=app --cov-fail-under=70
```
