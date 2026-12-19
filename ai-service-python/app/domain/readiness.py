"""Readiness check interface shared by the health API and infrastructure adapters."""

from collections.abc import Awaitable, Callable

type ReadinessCheck = Callable[[], Awaitable[bool]]
"""Returns whether one dependency is usable. Must bound its own run time and not raise."""
