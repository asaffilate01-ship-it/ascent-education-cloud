# UniPathway dashboard directory

All 21 roles use the assigned role in the workspace menu. Office Administrator, HR Officer and Secretary share a URL with different work areas. Platform Owner manages the platform across centres. Admissions Admin manages the centre pipeline. Jobs belongs to HR Officer. Mailbox names never grant permissions. Administrator audit access is independent of the selected dashboard. A route is not proof of live authorisation.

| Role | Home | Responsibility | First actions |
|---|---|---|---|
| Platform Owner | `/landlord` | Review centre configuration, accounts and operational readiness. | Centres, Accounts, Readiness, Finance |
| Centre Director | `/director` | Oversee admissions, learner support, staff and teaching delivery. | Admissions, Students, Staff, Schedule |
| Admissions Admin | `/admissions` | Check application records, supporting evidence and communications. | Applications, Documents, Email hub, Messages |
| Office Administrator | `/office` | Review approved capabilities and open assigned administrative tools. | My permissions, Email hub, Messages |
| HR Officer | `/office` | Check new applications and follow up with candidates. | Tutor applications, Email hub, Messages |
| Secretary | `/office` | Review approved tasks, scheduling and communication tools. | My permissions, Email hub, Messages |
| Lecturer | `/lecturer` | Organise your assigned teaching, resources and attendance. | Live classes, Schedule a class, Study materials, Attendance |
| Assessor | `/assessor` | Open your allocated assessment queue and record decisions. | My marking queue, Email hub, Activity log |
| Programme Leader | `/programme` | Review assessment approvals, curriculum, staffing and scheduling. | Assessment approval, Modules, Staff, Schedule |
| IQA / QA Officer | `/qa` | Inspect sampling, assessment decisions, appeals and audit records. | IQA decisions, Sampling readiness, Appeal reviews, Audit trail |
| Awarding Body / EQA | `/eqa` | Check authorised evidence access and activity history. | EQA access status, Activity log, Alerts |
| Welfare Officer | `/health` | Review authorised support requests and confidential welfare services. | Learner support, Health records, Email hub, Messages |
| Security Officer | `/security` | Review visitors, emergency procedures, occupancy and authorised CCTV. | Visitor reception, Emergency muster, Centre occupancy, CCTV access |
| Exams Officer | `/exams` | Review examination plans, candidate allocations and incidents. | Exam plans, Candidates, Schedule, Incidents |
| Finance Officer | `/finance` | Review invoices, payments, sponsor funding and reports. | Invoices, Payments, Sponsor funding, Reports |
| Marketing Officer | `/marketing` | Review authorised lead trends and communications. | Lead insights, Email hub, Messages |
| Agent | `/agent` | Manage recruitment sources, assigned applications, referrals and verified financial statements. | My leads, Applications, Messages |
| Student | `/student` | Open your invited lessons, resources, practical labs and career opportunities. | Live classes, Study materials, Assignments, Identity documents |
| Parent / Guardian | `/parent` | Review learning, attendance and progress shared with your account. | Shared learning, Attendance, Progress, Messages |
| University Partner | `/partner` | Open partner referral, application and offer services. | Referrals, Applications, Offers, Commissions |
| Employer Partner | `/employer` | Review your organisation’s jobs, candidates and internships. | Job posts, Candidates, Internships, Messages |

## Working with correspondence

1. Open Email to review the signed-in user's incoming and outgoing messages. The named MFA auditor can switch to Domain archive. Audit mode does not allow filing another user's message.
2. Choose File email from the open message. Select a file, or search for a student, application, course, module, lecturer or staff member. Check the record identifier before linking. Remove link keeps the original message.
3. Use Tasks to share an instruction and date with a verified centre colleague. They can complete it under Assigned to me. A task grants no email, case or student access. Avoid personal data in instructions. The file owner can follow the event history. Message opens are logged in the existing domain archive.
4. Compose a plain-text draft or reply from a filed email. Forward text never attaches files. Editing an unsent draft currently requires cancelling and replacing it. A draft is separate from the queue. SMTP acceptance is not delivery. Sent copies in webmail can create a second record if the provider also saves a copy. No automated matching by subject, name or email.

## Production controls

- The installed admissions network RPC returns a disabled response without collections until the centre gate is enabled. Only enable the existing referral gate with authorisation. Finance, commission statements, approvals and payments remain independent. Test a disabled gate, empty enabled queue, submitted application and a reviewed referral separately with authorised accounts.
- Use one new tracked Lovable migration from scripts/activation/unipathway-case-files.sql after 0055. Verify existing history function has not drifted before deployment. Review default grants, RLS and the SQL regression suite. No SQL has to run on Render. Publish the approved application and check /workspace, /communications and /case-files with MFA. The role catalogue describes access, it does not grant it.
- The case file owner is scoped by centre, identity and selected staff role. Directory search uses the browser's existing table policies. Identity checks for filing are separate from mailbox assignment. Domain audit does not expose private case notes or tasks. Mail retrieval rechecks access, including on direct message IDs. A change to the record's visibility does not automatically remove an existing file title. Apply the institution's retention rules to files, drafts, tasks and event metadata.
- No senders are installed by this migration. Separately approve a sender, controlled recipient and processing policy before any live SMTP test. Deploy unipathway-case-transport with its config entry. Use a new 32-byte random hexadecimal UNIPATHWAY_CASE_SEND_SECRET in both function and private worker environments, separate from the archive secret. Never expose it in the browser. Keep UNIPATHWAY_CASE_SEND_ENABLED unset until ready. Only an approved, enabled case_senders row matching an existing inbox_reader and current role can queue. Only the two current functional mailboxes are supported. The Render worker must be on the reviewed commit, in run mode, with the authorised mailbox in its inventory. Use a single instance.
- On activation, a healthy poll claims at most one queued message per sender. SMTP uses smtp.livemail.co.uk:465 with TLS and full-address authentication. A claim expires from eligibility after 24 hours in queue. Review sending or unknown outcomes manually against provider records. Never requeue blindly. To pause, disable the sender and unset the worker sending flag. Preserve the IMAP state disk. Check historic queued items before resuming. Neither cancellation nor pausing recalls accepted messages.
- Verification commands are node scripts/test-domain-mail.mjs, node --test scripts/tests/case-transport.test.mjs (Node 24) and the Vitest role-case-workspace suite. Use fixtures for all tests. Separately verify the published site with real roles after approval.

## Referral-only release

Apply scripts/activation/unipathway-referrals-only.sql together with the case file SQL in one tracked migration. Check the three installed function definitions against the reviewed versions first. The migration keeps the general network switch off, creates a separate referral switch for the active UniPathway centre and preserves the existing membership and MFA checks. It permits direct introductions with adult consent, acceptance and decline only. Disabling the dedicated switch suspends this access without deleting leads. Verify with node scripts/tests/referrals-only.mjs. The HR tutor application link uses the verified application ID and reference from the recruitment desk. Registered lecturers have separate files from applications. Existing records open a confirmation step before file creation.
