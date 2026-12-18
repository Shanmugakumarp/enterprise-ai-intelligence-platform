# Traceability

Every MVP feature in `BUILD_SPEC.md` §3 and every item of the §16 portfolio acceptance checklist, mapped to the [user stories](user-stories.md) that cover it. Feature numbers follow bullet order within each §3 subsection. Whether a story is Planned, Reduced, Blocked, or Deferred is stated once, in the story.

## §3 MVP features → stories

### 3.1 Knowledge Management

| # | Feature | Stories |
|---|---|---|
| 3.1.1 | Upload PDF, DOCX, TXT, and Markdown files | KM-01 |
| 3.1.2 | Validate extension, MIME type, and file-size limits | KM-01 |
| 3.1.3 | Store original files in Azure Blob Storage | KM-01 |
| 3.1.4 | Record metadata, checksum, owner, tenant, ingestion status, version | KM-02, KM-04 |
| 3.1.5 | Parse text and retain page/section information | KM-05 |
| 3.1.6 | Reprocess a document after parser or chunking changes | KM-04 |
| 3.1.7 | Show ingestion state: queued, processing, indexed, failed | KM-02 |
| 3.1.8 | Prevent duplicate uploads by content hash within the tenant | KM-03 |

### 3.2 RAG Playground

| # | Feature | Stories |
|---|---|---|
| 3.2.1 | Select a knowledge collection | PG-01 |
| 3.2.2 | Enter a test query | PG-01 |
| 3.2.3 | Display retrieved chunks, source metadata, relevance scores | PG-01 |
| 3.2.4 | Configure top-k and metadata filters | PG-01 |
| 3.2.5 | Compare vector-only search with hybrid search | PG-02 |
| 3.2.6 | Compare before/after reranking | PG-03 |
| 3.2.7 | Display the final context passed to the LLM | PG-04 |
| 3.2.8 | Save test cases into an evaluation dataset | PG-05 |

### 3.3 Enterprise AI Chat

| # | Feature | Stories |
|---|---|---|
| 3.3.1 | Start and list conversations | CH-03 |
| 3.3.2 | Send a question and stream or return an answer | CH-01 |
| 3.3.3 | Preserve conversation/thread identifiers | CH-03 |
| 3.3.4 | Retrieve relevant knowledge on each question | CH-01 |
| 3.3.5 | Show citations with document title and page/section | CH-01 |
| 3.3.6 | State clearly when evidence is insufficient | CH-02 |
| 3.3.7 | User feedback: helpful/not helpful, optional comment | CH-04 |

### 3.4 Agent Studio

| # | Feature | Stories |
|---|---|---|
| 3.4.1 | One predefined LangGraph workflow with typed state | AS-01 |
| 3.4.2 | Intent routing to knowledge, data-query, or investigation paths | AS-01 |
| 3.4.3 | Allowlisted tools with input/output schemas | AS-02 |
| 3.4.4 | Checkpointed workflow state | AS-03 |
| 3.4.5 | Visible execution steps and tool results, subject to authorization | AS-02 |
| 3.4.6 | Human approval interrupt for proposed side effects | AS-04, IC-02 |
| 3.4.7 | Resume or reject an interrupted workflow | AS-03, AS-04 |

### 3.5 AI Data Analyst

| # | Feature | Stories |
|---|---|---|
| 3.5.1 | Read-only SQL tool on a seeded demo schema | DA-01, DA-02 |
| 3.5.2 | Schema/table allowlist | DA-02 |
| 3.5.3 | SQL validation and query limits | DA-02 |
| 3.5.4 | Query timeout and maximum result rows | DA-02 |
| 3.5.5 | Parameterized values wherever possible | DA-02 |
| 3.5.6 | Structured result plus natural-language explanation | DA-01 |
| 3.5.7 | Audit record of query and execution metadata | DA-03 |
| 3.5.8 | Optional read-only MongoDB adapter | DA-04 |
| 3.5.9 | Never: unrestricted credentials, writes, DDL, stored procedures, multi-statement | DA-02 |

### 3.6 Incident Investigation Copilot

| # | Feature | Stories |
|---|---|---|
| 3.6.1 | Identify service, time range, and incident context | IC-01 |
| 3.6.2 | Retrieve runbooks and architecture documentation | IC-01 |
| 3.6.3 | Query demo incident and deployment data | IC-01 |
| 3.6.4 | Correlate evidence and identify gaps | IC-01 |
| 3.6.5 | Structured output: summary, observations, causes, evidence, confidence, next steps | IC-01 |
| 3.6.6 | Create a proposed action that requires approval | IC-02 |

### 3.7 Evaluation Studio

| # | Feature | Stories |
|---|---|---|
| 3.7.1 | Version-controlled evaluation datasets | EV-01 |
| 3.7.2 | Cases include question, expected answer/criteria, document IDs, expected tool behavior | EV-01 |
| 3.7.3 | Run an evaluation against a selected configuration | EV-02 |
| 3.7.4 | Evaluate retrieval and answer quality | EV-02 |
| 3.7.5 | Evaluate citations and agent tool selection | EV-02 |
| 3.7.6 | Record results and compare experiments | EV-03 |
| 3.7.7 | Send traces and evaluation runs to LangSmith where configured | EV-04 |
| 3.7.8 | Minimum dataset: 50 curated cases across categories | EV-01 |

### 3.8 Observability and Administration

| # | Feature | Stories |
|---|---|---|
| 3.8.1 | Application health and dependency status | AD-04 |
| 3.8.2 | Conversation and ingestion status views | AD-05, KM-02, CH-03 |
| 3.8.3 | Pending approvals | AD-01 |
| 3.8.4 | Request latency/error/token metadata | AD-05 |
| 3.8.5 | Trace links or identifiers for LangSmith runs | AD-05, EV-04 |
| 3.8.6 | User roles and tenant-scoped access | AD-03 |
| 3.8.7 | Audit history for approvals and tool actions | AD-02, DA-03 |
| 3.8.8 | Never expose secrets, private prompts, or raw document content in admin views | AD-02 |

## §16 portfolio acceptance checklist → stories

| # | Checklist item | Stories | Expected outcome |
|---|---|---|---|
| C1 | Angular, Node.js, and Python services run locally | PL-01 | Met |
| C2 | Documents can be uploaded, parsed, chunked, and indexed | KM-01, KM-02, KM-05 | Met |
| C3 | Embeddings are stored and searchable with pgvector | PG-01, CH-01 | Met mechanically; search quality is meaningless on fake embeddings until EAIP-081 |
| C4 | Semantic and hybrid retrieval can be compared | PG-02 | Met mechanically; a meaningful comparison needs real embeddings (EAIP-081) |
| C5 | Answers include validated citations or state that evidence is insufficient | CH-01, CH-02 | Met |
| C6 | LangGraph routes between knowledge, data, and investigation workflows | AS-01 | Met |
| C7 | Conversations/checkpoints persist and interrupted workflows can resume | CH-03, AS-03 | Met |
| C8 | SQL access is read-only, allowlisted, bounded, and audited | DA-02, DA-03 | Met |
| C9 | Side-effecting actions require explicit human approval | AS-04, IC-02 | Met |
| C10 | LangSmith traces are available with sensitive data redacted | EV-04 | Met |
| C11 | At least 50 evaluation cases can be run reproducibly | EV-01 | **Not met: 30 cases** |
| C12 | Evaluation results report actual metrics and limitations | EV-03 | **Blocked until EAIP-081** |
| C13 | Security tests cover tenant isolation, prompt injection, SQL abuse, approval tampering | PL-02 | Met |
| C14 | Application is deployed to Azure | PL-03 | Partial: manual, development login, fake models |
| C15 | README, architecture documentation, runbooks, and demo are complete | PL-04 | **Blocked until EAIP-081** (demo EAIP-079 waits on EAIP-062) |
