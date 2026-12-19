"""Per-request log line and the last-resort `500 internal_error` response."""

import logging
import time

from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.errors import problem_response

logger = logging.getLogger(__name__)


class RequestLogMiddleware:
    """Logs method, path, status, and duration of every request.

    Also turns an unexpected exception into `500 internal_error`, logged with its traceback.
    Starlette's own catch-all runs outside user middleware, where the correlation ID and its
    response header are no longer available, so the last-resort handler lives here.
    The query string is not logged: it may carry user input.
    """

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        started = time.perf_counter()
        status: int | None = None

        async def tracking_send(message: Message) -> None:
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
            await send(message)

        try:
            await self.app(scope, receive, tracking_send)
        except Exception:
            logger.exception("unhandled error")
            if status is not None:
                raise
            await problem_response(500)(scope, receive, tracking_send)
        finally:
            logger.info(
                "request completed",
                extra={
                    "method": scope["method"],
                    "path": scope["path"],
                    "status": status,
                    "duration_ms": round((time.perf_counter() - started) * 1000, 1),
                },
            )
