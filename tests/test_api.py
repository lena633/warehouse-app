import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app

ADMIN_HEADERS = {"X-User-Role": "admin"}
STOREKEEPER_HEADERS = {"X-User-Role": "storekeeper"}
SELLER_HEADERS = {"X-User-Role": "seller"}


@pytest.mark.asyncio
async def test_health_and_role_permissions() -> None:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Проверка работоспособности сервиса
        health = await client.get("/health")
        assert health.status_code == 200
        assert health.json()["status"] == "ok"

        # 2. Продавец не имеет доступа к аналитике (403)
        analytics_forbidden = await client.get(
            "/api/v1/analytics",
            headers=SELLER_HEADERS,
        )
        assert analytics_forbidden.status_code == 403

        # 3. Администратор имеет доступ к аналитике (200)
        analytics_ok = await client.get(
            "/api/v1/analytics",
            headers=ADMIN_HEADERS,
        )
        assert analytics_ok.status_code == 200

        # 4. Кладовщик не может оформить продажу (403)
        sale_forbidden = await client.post(
            "/api/v1/sales",
            json={"items": [], "idempotency_key": "role-test-key"},
            headers=STOREKEEPER_HEADERS,
        )
        assert sale_forbidden.status_code == 403


@pytest.mark.asyncio
async def test_request_id_and_error_type_contract() -> None:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Проверяем возврат заголовка X-Request-ID
        resp_ok = await client.get("/health", headers={"X-Request-ID": "test-req-123"})
        assert resp_ok.status_code == 200
        assert resp_ok.headers.get("X-Request-ID") == "test-req-123"

        # Проверяем наличие поля type у ошибки 404
        resp_404 = await client.get("/api/v1/products/999999/movements")
        assert resp_404.status_code == 404
        body = resp_404.json()
        assert body["type"] == "http_404"
        assert "request_id" in body
