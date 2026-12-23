# Corporate training register

Open **Employer partnerships → Corporate training → Open seat register** as a centre director with a current institutional session. The panel requires the employer privacy check. The register uses the signed-in director’s database session. It does not depend on an external bulk import service.

1. Verify the employer in the existing register. Course owners must independently approve an active catalogue entry under an active school with the canonical school code. Neither the application nor this migration promotes any draft. Study Abroad is separate and Quantminster belongs to Finance.
2. Select the verified employer, school and course. Enter the number of agreed places (1–1,000) and an internal evidence ID. This creates a proposed agreement. Do not enter documents, email addresses or learner names.
3. A different authorised director checks the signed terms and enters a distinct review reference. The proposer cannot confirm their own agreement.
4. Reserve up to 100 pseudonymous employee codes at once. Codes are scoped to the agreement. Releasing a seat retains its history and permits reuse. The register does not create invitations, accounts, course enrolments or invoices.

Every change takes a row lock or creates a unique agreement. A stale revision, a duplicate or insufficient capacity rolls back the whole batch. After an uncertain result refresh the register and compare the returned codes before retrying. Withdrawal of employer or course approval blocks additional reservations while allowing unused places to be released.

The optional corporate-bulk-enrol endpoint accepts tenantId, offerId, revision and references only. It uses the same user-scoped RPC. Legacy employee contact payloads are unsupported. Keep external integrations disabled until independently tested and authorised.

## Local verification

Run node scripts/test-corporate-school-seats.mjs and node scripts/test-centre-storage-policy.mjs. The employer-register-journey browser suite connects the director UI to an isolated PGlite database through synthetic authentication and a local request adapter. It uses two simulated directors. Provider authentication, actual storage transfers and live employer verification remain separate operational checks.
