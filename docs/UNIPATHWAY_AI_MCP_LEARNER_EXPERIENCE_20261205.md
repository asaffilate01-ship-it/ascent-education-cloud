# UniPathway — AI, MCP and learner experience increment (5 December 2026)

## Existing wiring inspected
- `StudentStudyTools.tsx` uses the existing authenticated read-only Edge endpoint; `studyEvidence.ts` validates result envelopes and source references.
- `unipathway-student-mcp.ts` implements a private opt-in first-party stateless MCP subset. It does not provide public external OAuth federation, agent mutations or model calls.
- `omniqora-model-policy.ts` supports approved provider/model pins and receipt validation for selected AI purposes. High-impact assessment purposes require a pin. A gateway receipt is not independent proof of model quality.
- `ai-tutor` requires caller-scoped membership and enrolment before provider invocation and quota consumption. The global widget is deliberately not mounted; keep the existing withdrawal regression test intact.
- Source inspection is not proof of hosted service activation or live student acceptance.

## Research and architectural decisions
- [Moodle AI tools](https://docs.moodle.org/500/en/AI_subsystem): role-aware placements, actions and providers; adapt the pattern to existing Omniqora purposes rather than introducing another AI gateway.
- [Khanmigo teacher tools](https://support.khanacademy.org/hc/en-us/articles/14799047733645-What-teacher-tools-are-available-on-Khanmigo): rubric drafts, lesson plans, recommendations and class snapshots. Treat proposed outputs as teacher-reviewed drafts, never published assessment.
- [Official MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk): typed tools, resources and transports. First-party pilot remains disabled until interoperability, identity/audience boundaries and RLS acceptance are verified.
- [LangGraph](https://github.com/langchain-ai/langgraph): durable agent execution and human oversight. Adopt reviewable workflow steps only after job ownership, idempotency, retry and approval contracts are established.
- [Awesome DESIGN.md](https://github.com/VoltAgent/awesome-design-md): design-system documentation inspiration; keep UniPathway's own PRODUCT.md and DESIGN.md authoritative, no external visual identity copied.

## Changes in this increment
- Source-backed study workspace: cancellable and timed requests, bounded UTF-8 response reading, local multi-word search and exact source-link association, explicit bounded result count.
- Responsive source choices, visible focus and task-led result layout; synthetic 360/390/768/1440px browser checks and screenshots.
- No paid LLM calls, external MCP connection, tool mutation, database migration or provider activation. No new dependency packages.

## Priorities
1. Validate outstanding dependency audit; resolve router/build and validation library advisories with compatibility checks.
2. Verify real read-tool and private MCP deployment, institutional session revocation, tenant isolation, quota and SDK conformance.
3. Add evaluation fixtures for source faithfulness, prompt injection, unsupported claims, privacy leakage and unsafe tool requests.
4. Design a teacher-controlled draft/review/publish flow for generated practice; never auto-award regulated grades.
5. Verify gateway model receipts, actual usage caps, opt-in permissions, failure recovery and real-device low-bandwidth experience before re-enabling the tutor.
