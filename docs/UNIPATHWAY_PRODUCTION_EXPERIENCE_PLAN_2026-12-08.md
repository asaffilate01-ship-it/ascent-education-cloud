# UniPathway production and experience priorities — 2026-12-08

## Evidence boundary
Review of main source and retrieved hosted CI metadata, not authenticated production acceptance. Main commit retrieved: 6ddc7d38ee1824843e96b39cb5ee70a4bade73d9; Production CI run 48016252544 passed. Existing generated dashboard and Edge Function inventories are dated snapshots; regenerate locally and reconcile all shared route components and non-frontend callers. The connected Supabase account did not expose UniPathway; never run changes against DISHBEE. All activation switches remain unchanged. Use /landlord/readiness and /director/readiness for current evidence.

## Careers delivery slice
Public /jobs is a navigation hub, not a claim of a public vacancies API. It links the existing student jobs workspace, employer job drafts, teaching-interest and independent XpertJobs searches. Student marketplace stays tenant/student scoped; filters and recorded application history use existing tables, with no extra access grants. Client deadline display is not a substitute for server enforcement. Existing directors and verified employers create draft opportunities; directors verify employers and approve publication. Do not grant public read access to existing private student opportunities.

Next: add explicitly consented public posting visibility through a minimal approved public projection, independent external job-seeker registration and candidate-only membership, private CV storage, saved searches, job alerts, application/withdrawal audit, employer ATS stages, job-expiry enforcement and moderation. Validate both public and private negative-access tests and the employer privacy forward patch before publication. Internal HR vacancies and external employer jobs must have separate owners, application workflows and privacy policies. No automatic UniPathway–XpertJobs data transfer.

## Dashboard acceptance priorities
| Role(s) | Next UX and workflow |
|---|---|
| Platform owner | Centre health, financial reconciliation, real integration/worker receipts, activation and incident queue |
| Centre director | Staff allocation, room/equipment capacity, cohort timetable, occupancy, finance and overdue actions |
| Admissions | Kanban plus compact list, consent/guardian, documents, appointment and verified enrolment handoff |
| Office / HR / secretary | Permission-scoped task queue, interviews, staff onboarding, recruitment evidence, communications |
| Agent | Schools, colleges, subagents, consented lead/referral funnel, expenses, statements and reconciliation, source performance |
| Student | Today/next class, resume learning, assignments, grades, fees, labs, career applications, offline recovery |
| Parent | Linked learner switch, attendance/results only where authorised, fee records, appointments and alerts |
| Lecturer | Today/next class, lesson builder, attendance, materials, marking queue, lab and screen control |
| Programme leader | Syllabus map, cohort planning, moderation and delivery evidence |
| Independent assessor / IQA | Review queues, draft recovery, rubric, independent moderation, evidence and appeal |
| External EQA | Restricted until awarding-body/centre/qualification/sample relationship, expiry and read audits verified |
| Exams | Candidate roster, room and timetable conflicts, incidents, approval and result release |
| Finance | Invoices, settlements, instalments, payment/refund reconciliation, agent statements |
| Marketing | Campaign attribution, enquiries, open-day tracking, consent and editorial approval |
| Welfare / security | Minimal role-specific records, safeguarding, facilities and physical incident evidence; no broad surveillance |
| University partner | Restricted until institution-specific membership and consented referral/offer/commission workflows exist |
| Employer | Organisation verification, draft approval, consented applicants and interview/placement feedback |
| Job seekers | Public route now; independent non-student account/dashboard and ATS pending backend approval |

## Integration acceptance gates
- Identity: confirm hosted project, migrations, RLS/storage policies, auth membership and MFA, two-centre and two-user negative tests. Validate real sign-in/recovery/role switch.
- Payments: contracted local PKR provider (Raast via approved PSP/bank, JazzCash or other contracted method), UK Stripe if eligible, idempotent verified webhooks, bank reconciliation/refunds and invoices. Never infer cash receipt.
- Communications: hosted branded mail, worker queues and delivery status, signed WhatsApp Business webhooks, opt-in templates, SMS where necessary, bilingual handoff.
- Teams: Graph app consent and licences, account/calendar/attendance/recording workers, room resource accounts, recordings access and failure handling.
- Technology labs: browser exercises and attempts, instructor join codes and access; approved AWS gateway with isolated scoped environments, quotas, TTL teardown and actual billing receipts. Azure/GCP only after independent provider acceptance. Add projects, git/SQL/data and AI exercises, exportable portfolios and instructor feedback.
- Language/audio: headset/device test, listen/repeat/dictation/conversation, consented recording upload and signed playback, speech/STT/feedback provider approval, teacher broadcast and low-bandwidth fallback. Do not claim formal IELTS scoring.
- Quantminster: versioned education-catalogue bridge and independent local simulator; server-only shared secret and authorised endpoint match. Add academy/research modules and synthetic paper-trading progress only through versioned scoped contracts. No real brokerage/trading from student accounts, no student PII transfer.
- Media: Teams worker and OBS local-intake test exist. Verify OBS ingestion gate, class/session linkage, signed recordings, retention, consent, storage quota and classroom playback. Add media librarian/editor roles, approval queue, transcripts/captions, thumbnail/chapters, course asset rights, export for marketing only with separate consent. Configure centre hardware, microphone/headset, camera and network failover; physical acceptance required.
- AI: approved provider endpoint, model receipt and budget per centre, retrieval provenance and permission checks, human-approved assessment and admission decisions; no sensitive records in unauthorised models.
- Native/PWA: real Android/iOS signed builds and store approval, push credentials, camera/mic permissions, deep links, protected cache/logout, interrupted upload/reconnect, offline limitations. Test 360/390/768/1024/1440 px and actual centre devices.
- Production: independent release evidence, backup/restore rehearsal, monitoring, error traces redacted, incident owner, accessibility keyboard and screen-reader checks, accurate empty/loading/error states. Avoid enabling defaults or publishing unverified qualification/jobs claims.

## PR follow-up
#443 and #445 retrieved CI passed; #444 typecheck/lint failed; #302 has conflicts, #245 and #149 are conflicting drafts. Review merge order and preserve privacy gates, never merge stale drafts or bypass checks. New changes in this branch require their own CI and authenticated production acceptance.
