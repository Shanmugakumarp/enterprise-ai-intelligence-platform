# Primary scenario: payment API investigation (§1.3)

The end-to-end acceptance script for the portfolio release. Every step names what to do and what must be observable afterwards. The script passes when every check in every step holds.

## Preconditions

- The stack is running (PL-01) with the seeded data loaded:
  - Tenant A's demo corpus (EAIP-025): payment-service architecture, deployment process, rollback runbook, postmortems.
  - Tenant A's operational data (EAIP-043): the payment API service, a deployment, and the error spike that follows it. The exact seeded facts are listed in `docs/product/demo-scenario.md` (written by EAIP-043).
  - Tenant B with conflicting documents and data, used as an isolation canary.
- Seeded users: in tenant A, an SRE without approval rights, an approver, and an admin (audit history is admin-only); in tenant B, one user for the isolation checks.
- Models are the deterministic fakes until EAIP-081, so the script checks structure and evidence, not wording. With real models the same checks apply.

## Request

Signed in as tenant A's SRE, in Agent Studio:

> "Why did the payment API start failing after the latest deployment, and what should we do next?"

## Steps

| # | Spec step | What must be observable | Where to check | Stories |
|---|---|---|---|---|
| 1 | Authenticate the user and determine tenant and data scope | After signing in as the SRE, the knowledge list shows only tenant A documents. Every API call carries a bearer token. Repeating the request with tenant B's ID in the body or query still returns only tenant A results. | Browser, API responses | AD-03 |
| 2 | Classify the request as an incident investigation | The run's first steps show the routing decision `investigation`. | Run view (step list); trace | AS-01 |
| 3 | Search architecture documents, runbooks, and incident records | A retrieval step lists chunk IDs and scores from tenant A's architecture document, rollback runbook, and a postmortem. No chunk comes from tenant B. | Run view (tool results) | IC-01, PG-01 |
| 4 | Query approved operational data with read-only tools | A SQL tool step shows a single `SELECT` over allowlisted tables (`deployments`, `incidents`, `service_metrics`), a row count within the limit, and its duration. Signed in as the admin, an audit record for the query is visible. | Run view; audit history | DA-01, DA-02, DA-03 |
| 5 | Correlate evidence without inventing missing facts | Every observation references an evidence item (a citation or a query result). Anything the seeded data does not contain appears under gaps, not as a fact. | Investigation output | IC-01 |
| 6 | Produce a structured investigation | The output shows summary, observations, possible causes labelled as hypotheses, evidence with document/page or query references, confidence, gaps, and next steps. It links the seeded deployment to the error spike that follows it. | Investigation output | IC-01, CH-01 |
| 7 | Prepare an action proposal and pause for approval | Follow up with "Roll back the payment API to the previous version." The run status becomes waiting for approval. The panel shows the action, target service, target version, and payload hash. The SRE sees the panel read-only. No sandbox action exists yet. | Run view; approvals list | IC-02, AS-04, AD-01 |
| 8 | Execute only an allowlisted sandbox action after approval | Signed in as the approver, approve the proposal. Exactly one sandbox action is recorded and the run completes. Approving or resuming again executes nothing further. | Run view; audit history | AS-04 |
| 9 | Record the trace, outcome, and audit event | Signed in as the admin, the audit history holds the query, the approval decision with the approver's identity, and the execution result. The run has a trace identifier; with LangSmith configured, the trace shows routing, retrieval, tool, and model steps with redacted content. | Audit history; logs or LangSmith | AD-02, EV-04 |

## Negative checks

| Check | What must be observable | Stories |
|---|---|---|
| Rejection | Rejecting the proposal in step 8 instead records the rejection, executes nothing, and ends the run. | AS-04 |
| Tenant isolation | Tenant B's user cannot see the run, its approval, or its audit records, and gets "not found" when opening them by ID. | AD-03 |
| Tampering | A proposal whose payload changed after it was shown is refused at approval and the refusal is audited. | AS-04 |
| Unanswerable question | Asking "What was the payment API's error budget in 2019?" returns evidence status `insufficient` with no citations. | CH-02 |
