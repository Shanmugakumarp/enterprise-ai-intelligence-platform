# User stories

Each story lists acceptance criteria, the issues that implement it, and its status (see [README](README.md#story-status)). The mapping from spec features to stories is in [traceability.md](traceability.md).

All stories assume a signed-in user whose tenant and role come from the backend, never from the request body. Until EAIP-080, sign-in is the development login (EAIP-013).

## Knowledge Management (§3.1)

### KM-01 Upload a document
**As an** engineering developer, **I want** to upload PDF, DOCX, TXT, and Markdown files **so that** the team's knowledge becomes searchable.
- A supported file under the size limit is accepted and appears in the document list with status `queued`.
- An unsupported type, a file whose content does not match its declared type, or an oversized file is rejected with a reason and stores nothing.
- The original file is kept in private storage; no storage key or URL appears in any response.

**Issues:** EAIP-017, EAIP-018, EAIP-020, EAIP-070 · **Status:** Planned

### KM-02 Track ingestion status
**As an** engineering developer, **I want** to see each document's ingestion status **so that** I know when it is searchable or why it failed.
- The list shows name, owner, version, and status: `queued`, `processing`, `indexed`, or `failed`. Each document record also stores its tenant and content checksum.
- Status updates without reloading the page until it reaches `indexed` or `failed`.
- A failed document shows an error reason (for example `no_extractable_text`).
- Only documents of the user's tenant are listed.

**Issues:** EAIP-019, EAIP-020, EAIP-024 · **Status:** Planned

### KM-03 Avoid duplicate uploads
**As an** engineering developer, **I want** re-uploading an identical file to reuse the existing document **so that** search results are not duplicated.
- Same content in the same tenant returns the existing document and starts no new ingestion.
- Same content in a different tenant creates an independent document.

**Issues:** EAIP-018 · **Status:** Planned

### KM-04 Reprocess a document
**As an** engineering developer, **I want** to reindex a document after parser or chunking changes **so that** search uses the improved processing.
- Reindex creates a new version; the previous version stays searchable until the new one is `indexed`, then search switches over at once.
- Reindex is refused while the document is already processing.
- Reindex requires a role allowed to manage documents.

**Issues:** EAIP-019, EAIP-020, EAIP-027 · **Status:** Planned

### KM-05 Keep page and section information
**As an** SRE, **I want** extracted text to keep page numbers and section headings **so that** citations point to the exact place in the source.
- PDF chunks carry page numbers; DOCX and Markdown headings become sections.
- An image-only PDF fails with `no_extractable_text` (OCR is out of scope); a corrupt file fails with `parse_failed`.

**Issues:** EAIP-021, EAIP-022, EAIP-023 · **Status:** Planned

## RAG Playground (§3.2)

### PG-01 Inspect retrieval for a query
**As an** engineering developer, **I want** to run a query against a knowledge collection and see what comes back **so that** I can judge retrieval quality.
- I can pick a collection, enter a query, and set top-k and metadata filters.
- Each result shows chunk text, document name, page/section, and relevance score.
- Results only ever include the user's tenant's documents.

**Issues:** EAIP-028, EAIP-036 · **Status:** Planned

### PG-02 Compare vector-only and hybrid retrieval
**As an** engineering developer, **I want** vector-only and hybrid results side by side **so that** I can see which strategy finds the right chunks.
- Both result lists show each chunk's rank per strategy and the fused score.
- An exact-term query (an error code or version string) visibly ranks differently between the two.

**Issues:** EAIP-032, EAIP-033, EAIP-036 · **Status:** Planned

### PG-03 Compare results before and after reranking
**As an** engineering developer, **I want** to toggle reranking and see rank changes **so that** I know whether the reranker helps.
- Each chunk shows its rank before and after reranking.
- If the reranker times out, results are shown unreranked and flagged as skipped.

**Issues:** EAIP-034, EAIP-036 · **Status:** Planned

### PG-04 See the exact context sent to the model
**As an** engineering developer, **I want** to see the final context passed to the LLM **so that** I can debug answers.
- The preview shows the passages in the order and with the delimiters used in the prompt.

**Issues:** EAIP-036 · **Status:** Planned

### PG-05 Save a query as an evaluation case
**As an** engineering developer, **I want** to save a Playground query as an evaluation case **so that** interesting queries become regression tests.
- A saved query becomes a draft case that exports to the versioned dataset format.

**Issues:** EAIP-064 · **Status:** Deferred (cut). Until then, cases are added to `evals/datasets/` by pull request.

## Enterprise AI Chat (§3.3)

### CH-01 Ask a question and get a cited answer
**As a** technical support engineer, **I want** to ask a question and get an answer with citations **so that** I can trust and verify it.
- Every question triggers retrieval over the user's tenant's documents.
- The answer shows an evidence status and citations with document title and page/section where available.
- Every citation refers to a chunk retrieved for that question; document names and pages come from stored metadata, not model text.
- The answer arrives as one response (no streaming, per EAIP-003).

**Issues:** EAIP-029, EAIP-030, EAIP-031, EAIP-041 · **Status:** Planned

### CH-02 Be told when evidence is missing
**As a** technical support engineer, **I want** the assistant to say when the documents do not support an answer **so that** I am not misled.
- A question with no supporting documents returns evidence status `insufficient`, lists the limitation, and shows no citations.
- Weak support returns `partial` with the missing pieces named.

**Issues:** EAIP-030, EAIP-041 · **Status:** Planned

### CH-03 Continue and revisit conversations
**As an** SRE, **I want** to start, list, and reopen conversations **so that** follow-up questions keep their context.
- I can start a new conversation and see my conversations newest first.
- Reopening a conversation shows its full history, including after a service restart.
- Other users' and other tenants' conversations are not visible or reachable by ID.

**Issues:** EAIP-039, EAIP-040, EAIP-041 · **Status:** Planned

### CH-04 Rate an answer
**As a** technical support engineer, **I want** to mark an answer helpful or not helpful with an optional comment **so that** the team learns where answers fail.
- Rating again replaces my previous rating for that answer.

**Issues:** EAIP-040, EAIP-041 · **Status:** Planned

## Agent Studio (§3.4)

### AS-01 Run the workflow and see how it was routed
**As an** engineering developer, **I want** to run the predefined agent workflow and see the routing decision **so that** I understand what the agent chose to do.
- A request is classified as knowledge, data query, investigation, or out of scope, and the route is shown.
- An out-of-scope request ends with an explanation and no tool calls.

**Issues:** EAIP-037, EAIP-050 · **Status:** Planned

### AS-02 See each step and tool result
**As an** engineering developer, **I want** to see every step, tool call, and result **so that** I can audit the agent's work.
- Each step shows the node, the tool used, and its bounded inputs and outputs.
- Only allowlisted tools ever appear; tool results the user's role may not see are hidden.

**Issues:** EAIP-042, EAIP-050 · **Status:** Planned

### AS-03 Survive interruption
**As an** SRE, **I want** an interrupted run to keep its state **so that** nothing is lost while waiting for approval or after a restart.
- A run waiting for approval is still waiting after a service restart and resumes from where it stopped.

**Issues:** EAIP-039, EAIP-048 · **Status:** Planned

### AS-04 Approve or reject a proposed action
**As an** engineering manager with approval rights, **I want** to see the exact proposed action and decide on it **so that** nothing changes without my consent.
- The approval panel shows the action, target, parameters, and payload hash.
- Approving runs the action once in the sandbox and records the result; approving twice does not run it again.
- Rejecting records the rejection and runs nothing.
- A user without approval rights sees the panel read-only; a proposal changed after it was shown is refused.

**Issues:** EAIP-048, EAIP-049, EAIP-050 · **Status:** Planned (approvals live in the run view; the standalone page was merged into EAIP-050)

## AI Data Analyst (§3.5)

### DA-01 Ask a data question in plain language
**As an** SRE, **I want** to ask about services, incidents, and deployments in plain language **so that** I get answers without writing SQL.
- The answer explains the result in plain language.
- In Agent Studio, the SQL tool step shows the generated query and the returned rows (AS-02).
- Queries run against the seeded demo schema.

**Issues:** EAIP-043, EAIP-046, EAIP-050 · **Status:** Reduced: no dedicated Data Analyst screen with a result table (EAIP-052 cut); in chat only the explanation is shown.

### DA-02 Run only safe queries
**As a** platform administrator, **I want** generated SQL limited to safe reads **so that** the agent cannot change or leak data.
- Writes, DDL, multi-statement input, stored procedures, and non-allowlisted tables or columns are rejected with a reason.
- Results are capped at the maximum row count and long queries time out.
- Values are bound as parameters wherever possible.
- The database principal itself is read-only, so a validation bypass still cannot write.

**Issues:** EAIP-044, EAIP-045, EAIP-068 · **Status:** Planned

### DA-03 Audit every query
**As a** platform administrator, **I want** every executed or rejected query recorded **so that** data access can be reviewed.
- Each record holds actor, time, query hash, row count, duration, and outcome, and appears in the audit history.

**Issues:** EAIP-045, EAIP-065 · **Status:** Planned

### DA-04 Query MongoDB data
**As an** SRE, **I want** read-only questions over MongoDB collections **so that** data outside SQL is reachable.

**Issues:** EAIP-053 · **Status:** Deferred (cut; optional in the spec)

## Incident Investigation Copilot (§3.6)

### IC-01 Investigate an incident
**As an** SRE, **I want** to describe an incident and get a structured investigation **so that** I find the likely cause faster.
- The service, time range, and incident context are extracted from the request; missing ones are listed as gaps.
- Runbooks, architecture documents, and demo incident and deployment data are all consulted.
- The output has a summary, observations, possible causes labelled as hypotheses, evidence with citations or query references, confidence, gaps, and next steps.
- Every observation points to an evidence item; nothing is stated without one.

**Issues:** EAIP-043, EAIP-047, EAIP-050 · **Status:** Planned

### IC-02 Propose a next action for approval
**As an** SRE, **I want** the copilot to propose an action instead of taking it **so that** a human decides.
- A requested action becomes a proposal and the run pauses; nothing runs until AS-04's approval.

**Issues:** EAIP-048, EAIP-049 · **Status:** Planned

## Evaluation Studio (§3.7)

### EV-01 Maintain a versioned evaluation dataset
**As an** engineering developer, **I want** evaluation cases kept in version control **so that** quality checks are repeatable.
- Each case holds the question, expected answer or criteria, relevant document IDs, and expected tool behavior where relevant; CI rejects invalid cases.
- The dataset covers every category in `BUILD_SPEC.md` §11.2.

**Issues:** EAIP-055, EAIP-057 · **Status:** Reduced: 30 cases instead of the spec's minimum of 50.

### EV-02 Run an evaluation for a configuration
**As an** engineering developer, **I want** to run the dataset against a chosen configuration **so that** changes are measured, not guessed.
- A run records its configuration (models, prompt versions, retrieval settings, commit).
- It reports retrieval, answer, citation, and routing/tool-selection metrics.
- With fake models, model-judged metrics are reported as not run rather than faked.

**Issues:** EAIP-056, EAIP-058, EAIP-059, EAIP-060, EAIP-061 · **Status:** Planned

### EV-03 Compare experiments
**As an** engineering manager, **I want** to compare evaluation runs **so that** I can see whether a change helped.
- The Studio lists runs, shows metrics by category, compares two runs, and drills into failing cases.
- Limitations are shown next to every metric.

**Issues:** EAIP-062, EAIP-063 · **Status:** Blocked: the Studio works, but real-model results wait on EAIP-081.

### EV-04 Trace runs in LangSmith
**As an** engineering developer, **I want** traces and evaluation runs in LangSmith when it is configured **so that** I can inspect model and tool steps.
- Secrets, tokens, connection strings, and document content are redacted before export.
- Everything still works with LangSmith switched off.

**Issues:** EAIP-054, EAIP-061 · **Status:** Planned

## Observability and Administration (§3.8)

### AD-01 Review pending approvals
**As a** platform administrator, **I want** to see all pending approvals in my tenant **so that** nothing waits unnoticed.

**Issues:** EAIP-050, EAIP-065 · **Status:** Planned

### AD-02 Review audit history
**As a** platform administrator, **I want** the history of approvals and tool actions **so that** I can answer who did what.
- Admin views never show secrets, private prompts, or raw document content.
- Users without the admin role are refused.

**Issues:** EAIP-065 · **Status:** Planned

### AD-03 Control access by role and tenant
**As a** platform administrator, **I want** access governed by role and tenant **so that** users see and do only what they should.
- Each user sees only their tenant's data across documents, conversations, runs, and approvals.
- Upload, reindex, approval, and admin actions require the matching role.

**Issues:** EAIP-012, EAIP-013, EAIP-066 · **Status:** Reduced: development login only until EAIP-080.

### AD-04 Check application health
**As a** platform administrator, **I want** to see whether the services and database are up **so that** I can tell an outage from a bug.
- The dashboard shows aggregated health of the Node and Python services and the database.

**Issues:** EAIP-016 · **Status:** Reduced: no per-dependency admin view (cut from EAIP-065).

### AD-05 See operational metrics and trace links
**As a** platform administrator, **I want** ingestion and conversation status views, latency, error, and token metadata, and links to LangSmith traces **so that** I can diagnose failures.

**Issues:** EAIP-065 (cut part) · **Status:** Deferred. Trace identifiers are still logged (EAIP-054).

## Platform and delivery (§16 checklist items without a module)

### PL-01 Run the whole stack locally
**As an** engineering developer, **I want** one command to start Angular, Node, Python, and the database **so that** anyone can run the project.

**Issues:** EAIP-010, EAIP-016 · **Status:** Planned

### PL-02 Prove the security controls
**As a** reviewer of this portfolio, **I want** automated tests for tenant isolation, prompt injection, SQL abuse, and approval tampering **so that** the security claims are backed by evidence.

**Issues:** EAIP-066, EAIP-067, EAIP-068, EAIP-069 · **Status:** Planned

### PL-03 Use a deployed demo
**As a** reviewer of this portfolio, **I want** the application running in Azure **so that** I can see it without a local setup.

**Issues:** EAIP-076 · **Status:** Reduced: manual deployment, development login behind an IP allowlist, fake models until EAIP-081.

### PL-04 Understand and demo the system
**As a** reviewer of this portfolio, **I want** a README, architecture documents, runbooks, and a recorded demo **so that** I can understand the system quickly.

**Issues:** EAIP-078, EAIP-079 · **Status:** Blocked: the recorded demo (EAIP-079) waits on real evaluation results (EAIP-081 via EAIP-062).
