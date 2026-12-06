# Hosted demo navigation acceptance

Run from the reviewed repository:

```sh
node scripts/audit-demo-navigation.mjs
node scripts/audit-demo-navigation.mjs --json > demo-navigation-acceptance.json
```

The static checker reads the current TypeScript AST for the role catalogue, role homes, desktop sidebar, mobile tabs, App route declarations and role wrappers. It rejects missing or duplicate routes, unknown guard shapes and active-role exclusions. Conditional menu paths are included as candidates. It does not execute the application, infer database permissions, inspect real student data or verify a feature button.

The JSON lists every distinct role/destination pair, source channels and route line. Hosted reads and writes deliberately remain "not verified". The protected isolated-demo acceptance workflow produces the report before it attempts approved fictional-account verification. Keep this report with acceptance evidence; do not edit a generated source match into a live pass.

## Full hosted demonstration gate

- Provision an independently verified disposable UniPathway project and synthetic centre, no real data or production provider credentials. Confirm no shared account can authenticate against the live education project. Keep required MFA, verified membership, RLS and storage isolation unchanged.
- Seed several distinct fictional centres, learners, staff, courses, enrolments, guardian links, class schedules, assessment attempts, supplier/partner organisations, invoices, communications and lab requests. Document which workflow is backed by the real product implementation and which provider must be replaced with an isolated test adapter.
- For each role/destination in the matrix, use its verified active role on phone, tablet and desktop. Record the exact source/deployed commit, expected and observed UI, loading/error/empty states, authorised data read, safe creation or update, receipt, negative permission test and reset. Include actual Android/iOS and installed PWA acceptance.
- Validate all cross-role handoffs (admissions to enrolment, teacher to learner, assessor to independent QA, finance to receipt, operations to approved provider); confirm each feature's side effects are intercepted by a synthetic provider or explicitly disabled. Never send real messages, payments, CCTV or AI payloads through the demo.
- A separate operator must verify the isolated project, fixture accounts, environment and host. The code-only browser practice academy is a training exercise, not evidence for this hosted matrix. Do not advertise full authenticated demo coverage until these checks pass.

Existing data-integrity, permissions, security and production CI checks remain required.
