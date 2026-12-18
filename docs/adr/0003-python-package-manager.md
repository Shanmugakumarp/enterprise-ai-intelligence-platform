# ADR-0003: uv with a committed lock file

- **Status:** Accepted
- **Date:** 2026-12-18
- **Settles:** `BUILD_SPEC.md` §19 "Python package manager"

## Context

The spec suggests `uv` and asks for a lock file used in CI (§4.2 "Pin dependencies in lock files"). There is no existing team standard to follow.

## Decision

- Manage the Python service with **uv**: `pyproject.toml` declares dependencies, `uv.lock` is committed.
- CI and Docker builds install with `uv sync --locked`, which fails if the lock file is out of date.
- uv also provisions the Python version from ADR-0002.
- Developer tools (ruff, mypy, pytest) are dev dependencies in the same project, run through `uv run`.

## Consequences

- One tool covers interpreter install, virtual environment, dependency resolution, and locking.
- Builds are reproducible from the lock file; an unlocked dependency change fails CI instead of drifting.
- Contributors need uv installed (it is on the development machine).
