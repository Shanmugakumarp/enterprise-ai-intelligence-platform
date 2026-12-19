"""PostgreSQL connection pool (psycopg 3) and its readiness check."""

import asyncio
import logging

from psycopg_pool import AsyncConnectionPool

from app.api.health import ReadinessCheck
from app.core.config import Settings

logger = logging.getLogger(__name__)


async def open_pool(settings: Settings) -> AsyncConnectionPool:
    """Open the pool without waiting for connections, so the service starts while the
    database is down; readiness reports `down` until connections succeed."""
    pool = AsyncConnectionPool(
        settings.database_url.get_secret_value(),
        min_size=settings.db_pool_min_size,
        max_size=settings.db_pool_max_size,
        open=False,
        name="ai-service",
        # Validate a connection on checkout, so a database restart is noticed at once.
        check=AsyncConnectionPool.check_connection,
    )
    await pool.open(wait=False)
    return pool


def database_check(pool: AsyncConnectionPool, timeout_seconds: float) -> ReadinessCheck:
    async def check() -> bool:
        try:
            async with asyncio.timeout(timeout_seconds), pool.connection() as connection:
                await connection.execute("SELECT 1")
        except Exception as error:
            # Type name only: driver messages can include host and user names.
            logger.warning("database readiness check failed: %s", type(error).__name__)
            return False
        return True

    return check
