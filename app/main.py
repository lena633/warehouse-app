import json
import logging
import time
import uuid
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.domain.exceptions.base import DomainException
from app.infrastructure.database.connection import (
    AsyncSessionLocal,
    engine,
)
from app.infrastructure.database.models import Base
from app.infrastructure.database.seed import seed_initial_data
from app.interfaces.api.routes import (
    analytics,
    imports,
    inventory,
    products,
    receipts,
    sales,
    suppliers,
    users,
)

logger = logging.getLogger("warehouse_api")
logging.basicConfig(level=logging.INFO, format="%(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSessionLocal() as session:
        await seed_initial_data(session)

    yield


app = FastAPI(
    title="API складського обліку",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def structured_logging_middleware(
    request: Request,
    call_next: Callable[[Request], Awaitable[Response]],
) -> Response:
    request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
    request.state.request_id = request_id
    start_time = time.perf_counter()

    response = await call_next(request)

    duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
    log_record = {
        "level": "INFO",
        "request_id": request_id,
        "method": request.method,
        "path": request.url.path,
        "status_code": response.status_code,
        "duration_ms": duration_ms,
    }
    logger.info(json.dumps(log_record, ensure_ascii=False))
    response.headers["X-Request-ID"] = request_id
    return response


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException) -> JSONResponse:
    request_id = getattr(request.state, "request_id", str(uuid.uuid4()))
    error_type = f"http_{exc.status_code}"
    if isinstance(exc.detail, dict):
        message = exc.detail.get("message", "Помилка виконання запиту")
        extra: dict[str, Any] = {k: v for k, v in exc.detail.items() if k != "message"}
    else:
        message = str(exc.detail)
        extra = {}

    return JSONResponse(
        status_code=exc.status_code,
        headers={"X-Request-ID": request_id},
        content={
            "type": error_type,
            "detail": exc.detail,
            "message": message,
            "request_id": request_id,
            **extra,
        },
    )


@app.exception_handler(DomainException)
async def domain_exception_handler(
    request: Request, exc: DomainException
) -> JSONResponse:
    request_id = getattr(request.state, "request_id", str(uuid.uuid4()))
    return JSONResponse(
        status_code=409,
        headers={"X-Request-ID": request_id},
        content={
            "type": exc.__class__.__name__,
            "detail": exc.message,
            "request_id": request_id,
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    request_id = getattr(request.state, "request_id", str(uuid.uuid4()))
    return JSONResponse(
        status_code=422,
        headers={"X-Request-ID": request_id},
        content={
            "type": "validation_error",
            "detail": exc.errors(),
            "request_id": request_id,
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    request_id = getattr(request.state, "request_id", str(uuid.uuid4()))
    logger.exception(
        json.dumps(
            {
                "level": "ERROR",
                "request_id": request_id,
                "path": request.url.path,
                "error": exc.__class__.__name__,
            }
        )
    )
    return JSONResponse(
        status_code=500,
        headers={"X-Request-ID": request_id},
        content={
            "type": "internal_server_error",
            "detail": "Внутрішня помилка сервера",
            "request_id": request_id,
        },
    )


app.include_router(users.router)
app.include_router(products.router)
app.include_router(suppliers.router)
app.include_router(imports.router)
app.include_router(receipts.router)
app.include_router(inventory.router)
app.include_router(sales.router)
app.include_router(analytics.router)


@app.get("/health", tags=["Система"])
async def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "service": "warehouse-api",
    }
