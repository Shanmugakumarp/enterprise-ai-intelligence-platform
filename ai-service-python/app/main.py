"""Application factory. Run with `uvicorn app.main:create_app --factory`."""

from collections.abc import AsyncIterator, Mapping
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.api import health
from app.core.config import Settings
from app.core.correlation import CorrelationIdMiddleware
from app.core.errors import install_error_handlers
from app.core.logs import configure_logging
from app.core.request_log import RequestLogMiddleware
from app.domain.readiness import ReadinessCheck
from app.infrastructure.database import database_check, open_pool


def create_app(
    settings: Settings | None = None,
    readiness_checks: Mapping[str, ReadinessCheck] | None = None,
) -> FastAPI:
    """Build the app. `readiness_checks` replaces the real database check in tests."""
    settings = settings or Settings()
    configure_logging(settings.log_level)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        if readiness_checks is not None:
            app.state.readiness_checks = readiness_checks
            yield
            return
        pool = await open_pool(settings)
        try:
            app.state.readiness_checks = {
                "database": database_check(pool, settings.readiness_timeout_seconds)
            }
            yield
        finally:
            await pool.close()

    app = FastAPI(
        title="Enterprise AI Intelligence Platform — AI service",
        version="0.1.0",
        lifespan=lifespan,
    )
    app.include_router(health.router)
    install_error_handlers(app)
    # Added last = outermost: the correlation ID is set before anything else runs.
    app.add_middleware(RequestLogMiddleware)
    app.add_middleware(CorrelationIdMiddleware)
    return app
