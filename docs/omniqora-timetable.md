# UniPathway timetable decisions

Companion service [Omniqora PR 314](https://github.com/asaffilate01-ship-it/seamless-comms-suite/pull/314) extends the private academic desk. Review together with the independent academic desk previews in UniPathway PR 626 and Omniqora PR 313. These changes do not require a new desktop application.

## Who does what

| Journey | What happens |
| --- | --- |
| Lecturer at /schedule | Check linked classes, select a reserved draft or weekly class, choose a verified creation, move or cancellation, review and send. While pending, the tutor can withdraw with a reason. |
| Centre director at /director/schedule | Open the same linked class, compare current and proposed times, then approve or decline with a reason and explicit confirmation. |
| Learners and staff | Existing authorised timetable queries and realtime updates read the committed lecture. An approval preserves its ID, lecturer, module, cohort, duration and term end. Mid-term moves update the effective start in the timetable and retain the old schedule in the audit trail. |
| Recovery | Reopen the class to read the authoritative state and latest ten requests. If an approval response is lost, compare the saved class and version with the decision before retrying. Replaying the same ID and payload cannot apply it twice. |

## Supported operations

The centre provisions explicit options for a bounded weekly run of up to 366 days. The original schema allows weekdays and 90-minute lessons. Existing 45-minute rows are supported only in centres whose schema already permits them. The exchange does not alter teaching limits.

- For creation, reserve an unused lecture UUID in the binding. Provide a private draft with term dates, cohort, academic year and semester and one or more create choices. A director approval inserts one 90-minute class and consumes the draft in the same transaction. Keep each draft revision immutable.
- For moves, use move choices. A future series keeps its original dates. An ongoing series changes from tomorrow in Pakistan time, with no edits to historical attendance. Review the separate dated meetings, recordings and assignments first. The previous weekly pattern is available in the audit journal.
- To offer cancellation, provision a cancel choice matching the current weekday, time and room exactly. Approval deactivates the entire remaining series. It cannot be used to cancel just one meeting or restore an inactive class. No changes are offered on an ongoing class's teaching day.
- Tutors submit the complete reviewed choice with their proposal. A changed time, operation, effective date or evidence reference requires a fresh review. Directors see the operation and must confirm explicitly. Never repurpose a choice UUID.

The open dashboard checks the selected class every minute and on reconnect or return. For unattended reconciliation, register `select uni_timetable.reconcile()` with an approved database owner scheduler after private testing. A five-minute interval is a starting point. Each invocation marks up to 100 pending requests stale on role, eligibility, binding, choice, date or version changes and skips locked reviews. A full batch warrants another pass. The function cannot create classes, grant access, send invitations or approve proposals. Monitor failures and the last successful run in the scheduler. Stop the job before disabling the service. A fresh authenticated check still evaluates room capacity and all dates before approval.

## Commissioning checklist

1. Rehearse on a disposable copy. Back up the centre database and the academic SQLite file with its WAL. Confirm the existing timetable schema, updated_at trigger, schedule change audit, institutional MFA check and concurrent room, module, lecturer and cohort exclusion constraints. Confirm the eligibility and dated assignment tables from the optional school records work. Do not replay historical migration chains.
2. Review scripts/activation/omniqora-timetable.sql as an independent additive installation. It creates empty private tables, two restrictive policies and one authenticated RPC. It is outside automatic migrations. Keep uni_timetable outside the exposed schemas. Check authenticated access and recovery using the intended database owner before any hosted use.
3. Configure a distinct reviewed academic desk origin, centre, run and registration. The director and lecturer must be different roster members with matching institutional identities, current MFA and active grants. Configure scheduleLecture, seats and verified planning windows on the private service. The service reads release evidence on each operation.
4. Provision a unique EDU_UNIPATHWAY_TIMETABLE_KEY on the private service only. Store its SHA-256 digest of the lowercase hexadecimal text in the corresponding private binding. Never log request headers or copy keys into client settings. Bind one immutable run to one tenant, saved lecture, module, tutor, director, approval record and expiry. Verify the tutor has a non-self-approved active eligibility record.
5. The centre provisions up to 32 reviewed choice records per run. Each needs a unique UUID, ISO weekday, PKT start time, matching room ID, full validity period, expiry and evidence UUID. Use stable room codes with letters, digits, hyphens or underscores. Keep rows disabled until approval. Do not store meeting links as room codes. Exclude any outside resource that has no reliable availability evidence.
6. Deploy the matching service, gateway and UI privately before enabling a synthetic binding. Verify every date, capacity, role withdrawal and conflicts with external calendars. Re-run the rehearsal after any schema or server change. Existing calendar integrations require separate confirmation.

The source of truth is the UniPathway database. The private service reads it on demand and reconciles after writes. The optional Factory notification feed is separate and conveys no booking authority. A record in the outbox never establishes that a timetable changed successfully.

## Stop and recover

Suspend new decisions by removing the gateway binding or private key. An enabled database binding continues to block ordinary direct edits even after its expiry. To restore manual control, reconcile open requests, retain the decision evidence, then disable the matching binding under centre change control. Preserve the run mapping and both journals. An authorised external change makes an outstanding request stale on the next read. Resolve any outstanding provider invitations separately.

## Synthetic verification

Use Node 24 with dependencies installed in both checkouts. The one-repository database rehearsal runs with npm run test:db and can also run independently.

```sh
node scripts/test-omniqora-timetable.mjs
node scripts/test-omniqora-timetable.mjs /absolute/path/to/seamless-comms-suite/services/content-creator-lab
node --test services/education-link/desk.test.mjs
```

The combined test routes the actual Edge handler into the private service, a temporary SQLite database and PGlite. Auth, release records, role identities, HTTP transport and the classroom roster are synthetic. The browser suite e2e/timetable-review.spec.ts exercises complementary tutor and director interactions with isolated responses. Use the synthetic browser environment from the production CI workflow. Physical and hosted acceptance remain separate.
