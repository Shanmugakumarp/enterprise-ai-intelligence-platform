# ADR-0005: Four tenant-scoped roles

- **Status:** Accepted
- **Date:** 2026-12-18
- **Settles:** role model (backlog EAIP-003); the per-endpoint and per-tool matrix is EAIP-005

## Context

The stories in `docs/product/user-stories.md` gate actions by role: uploading and reindexing documents, running agents and evaluations, approving proposed actions, and viewing audit history. The spec requires approval for every side effect (§12.4) and tenant-scoped access everywhere (§12.1). Personas and their likely roles are in `docs/product/README.md`.

## Decision

Each user belongs to exactly one tenant and holds one or more of these roles, all scoped to that tenant:

| Role | Grants |
|---|---|
| `viewer` | Read documents, chat, rate answers, view agent runs and evaluation results |
| `analyst` | Everything `viewer` has, plus upload and reindex documents, use the RAG Playground, start agent runs, run evaluations |
| `approver` | Approve or reject action proposals |
| `admin` | View audit history and all pending approvals in the tenant |

- `approver` and `admin` grant nothing beyond their own rows; a user who also needs to read or run things holds `viewer` or `analyst` as well.
- No role grants another: `admin` does not imply `approver`, so seeing the audit trail never includes the power to approve (separation of duties).
- Roles are stored with the user record and read on every request; the token carries identity only.

## Consequences

- Guards check a role and the tenant on each request; the matrix in EAIP-005 lists which role each endpoint and tool requires.
- Users and roles are seeded; there is no role-management screen in the first release (cut from EAIP-065).
- Approval rights can be granted without upload rights and vice versa, which the primary scenario relies on (an SRE without approval rights, a separate approver).
- This replaces the single `users.role` column in `BUILD_SPEC.md` §7 with a set of roles per user; the storage shape is designed in EAIP-005.
