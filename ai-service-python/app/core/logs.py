"""JSON log lines on stdout, each carrying the current request's correlation ID."""

import json
import logging
import sys
from datetime import UTC, datetime
from typing import Any

from app.core.correlation import current_correlation_id

# Attributes every LogRecord has; anything else on a record came from `extra=`.
# `color_message` is uvicorn's ANSI-coloured duplicate of `message`.
_RECORD_ATTRIBUTES = frozenset(vars(logging.LogRecord("", logging.INFO, "", 0, "", None, None))) | {
    "message",
    "asctime",
    "color_message",
}


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        entry: dict[str, Any] = {
            key: value for key, value in vars(record).items() if key not in _RECORD_ATTRIBUTES
        }
        entry |= {
            "timestamp": datetime.fromtimestamp(record.created, UTC).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "correlation_id": current_correlation_id(),
        }
        if record.exc_info:
            entry["exception"] = self.formatException(record.exc_info)
        return json.dumps(entry, default=str)


class _JsonStdoutHandler(logging.StreamHandler[Any]):
    pass


def configure_logging(level: str) -> None:
    """Send all records, including uvicorn's, through one JSON handler on stdout."""
    root = logging.getLogger()
    for handler in [h for h in root.handlers if isinstance(h, _JsonStdoutHandler)]:
        root.removeHandler(handler)
    handler = _JsonStdoutHandler(sys.stdout)
    handler.setFormatter(JsonFormatter())
    root.addHandler(handler)
    root.setLevel(level)

    # uvicorn installs its own plain-text handlers before it loads the app factory.
    for name in ("uvicorn", "uvicorn.error"):
        uvicorn_logger = logging.getLogger(name)
        uvicorn_logger.handlers.clear()
        uvicorn_logger.propagate = True
    # RequestLogMiddleware writes the per-request line; uvicorn's would duplicate it with the
    # client address.
    access_logger = logging.getLogger("uvicorn.access")
    access_logger.handlers.clear()
    access_logger.propagate = False
