"""Liveness and readiness probes for the container platform (openapi-internal `Probe`).

Probes answer with the `Probe` body, never problem details, including on 503.
"""

import asyncio
from collections.abc import Awaitable, Callable, Mapping
from typing import Literal

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel

ReadinessCheck = Callable[[], Awaitable[bool]]
"""Returns whether one dependency is usable. Must bound its own run time and not raise."""

router = APIRouter(prefix="/health", tags=["health"])


class Probe(BaseModel):
    status: Literal["ok", "down"]
    checks: dict[str, Literal["up", "down"]] | None = None


@router.get("/live", response_model=Probe, response_model_exclude_none=True)
async def get_liveness() -> Probe:
    return Probe(status="ok")


@router.get(
    "/ready",
    response_model=Probe,
    responses={503: {"model": Probe, "description": "A dependency is unavailable."}},
)
async def get_readiness(request: Request) -> JSONResponse:
    checks: Mapping[str, ReadinessCheck] = request.app.state.readiness_checks
    names = list(checks)
    results = await asyncio.gather(*(checks[name]() for name in names))
    probe = Probe(
        status="ok" if all(results) else "down",
        checks={name: "up" if ok else "down" for name, ok in zip(names, results, strict=True)},
    )
    return JSONResponse(probe.model_dump(), status_code=200 if probe.status == "ok" else 503)
