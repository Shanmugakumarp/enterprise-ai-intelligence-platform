"""Correlation IDs: read or create one per request, expose it to logs and error bodies.

The Node API sends `X-Correlation-Id` (docs/api/README.md "Correlation IDs"). A value that is
not a UUID is replaced, so callers cannot inject arbitrary text into logs.
"""

from contextvars import ContextVar
from uuid import UUID, uuid4

from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

HEADER = "X-Correlation-Id"

_correlation_id: ContextVar[str | None] = ContextVar("correlation_id", default=None)


def current_correlation_id() -> str | None:
    """The current request's correlation ID, or None outside a request."""
    return _correlation_id.get()


def _accept_or_generate(value: str | None) -> str:
    if value:
        try:
            return str(UUID(value))
        except ValueError:
            pass
    return str(uuid4())


class CorrelationIdMiddleware:
    """Pure ASGI middleware, so the context variable is visible to the endpoint and handlers."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        incoming = MutableHeaders(scope=scope).get(HEADER)
        correlation_id = _accept_or_generate(incoming)
        token = _correlation_id.set(correlation_id)

        async def send_with_header(message: Message) -> None:
            if message["type"] == "http.response.start":
                MutableHeaders(scope=message)[HEADER] = correlation_id
            await send(message)

        try:
            await self.app(scope, receive, send_with_header)
        finally:
            _correlation_id.reset(token)
