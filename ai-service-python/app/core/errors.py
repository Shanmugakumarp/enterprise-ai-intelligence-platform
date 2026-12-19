"""RFC 9457 problem details for every error response (docs/api/README.md "Errors").

Bodies carry a stable `code` and the request's `correlation_id`; they never carry exception
text, stack traces, or request input.
"""

from collections.abc import Mapping
from http import HTTPStatus

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from app.core.correlation import current_correlation_id

PROBLEM_TYPE = (
    "https://github.com/Shanmugakumarp/enterprise-ai-intelligence-platform"
    "/blob/main/docs/api/README.md#errors"
)
PROBLEM_MEDIA_TYPE = "application/problem+json"

# Catalogue codes (docs/api/README.md) for statuses with a single code. A status missing here
# raises KeyError, which surfaces as `500 internal_error`: an error response never carries a
# code outside the catalogue. Statuses with several codes (409, 422) need an explicit code
# when a feature first returns them.
_CODES = {
    400: "validation_failed",
    401: "unauthenticated",
    403: "forbidden",
    404: "not_found",
    405: "method_not_allowed",
    413: "payload_too_large",
    415: "unsupported_media_type",
    500: "internal_error",
    503: "upstream_unavailable",
    504: "upstream_timeout",
}


def problem_response(
    status: int,
    *,
    detail: str | None = None,
    errors: list[dict[str, str]] | None = None,
    headers: Mapping[str, str] | None = None,
) -> JSONResponse:
    correlation_id = current_correlation_id()
    if correlation_id is None:
        raise RuntimeError("problem_response called outside CorrelationIdMiddleware")
    body: dict[str, object] = {
        "type": PROBLEM_TYPE,
        "title": HTTPStatus(status).phrase,
        "status": status,
        "code": _CODES[status],
        "correlation_id": correlation_id,
    }
    if detail is not None:
        body["detail"] = detail
    if errors is not None:
        body["errors"] = errors
    return JSONResponse(body, status_code=status, headers=headers, media_type=PROBLEM_MEDIA_TYPE)


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(HTTPException)
    async def http_exception(_: Request, exc: HTTPException) -> JSONResponse:
        detail = exc.detail if exc.detail != HTTPStatus(exc.status_code).phrase else None
        return problem_response(exc.status_code, detail=detail, headers=exc.headers)

    @app.exception_handler(RequestValidationError)
    async def validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        # Only location and message: the rejected input may hold secrets or document text.
        errors = [
            {"field": ".".join(str(part) for part in error["loc"]), "message": error["msg"]}
            for error in exc.errors()
        ]
        return problem_response(400, errors=errors)
