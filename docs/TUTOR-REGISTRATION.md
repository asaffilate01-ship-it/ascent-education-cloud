# Tutor and lecturer registration

The new application runs at /teach-with-us/apply. The existing /teach-with-us page links to it and keeps full-time recruitment questions separate by email. Do not circulate the application link until the receipt test passes on the public domain. Applicants who previously sent material should choose Yes to the earlier application question and use the same email where possible. There is no inbox import or automatic record merge.

The form records 36 fields including a separate WhatsApp number, a plain-text CV and a typed declaration. Drafts live only in the current page. The server rejects unknown fields, attachments, invalid choices and oversized requests. An unchanged retry from the same page reuses the request ID. A new visit or edited form can create another application. Keep identification, original certificates, full address, emergency contacts and referee details out of initial intake. Collect them through an approved verification channel later.

## Release order

1. Leave both intake switches off. Verify a restorable backup, tracked migration history, the active unipathway tenant, institutional session checks and working HR or centre director accounts. Check retention, deletion and applicant notice with the centre. The legacy recruitment enquiry tables are independent.
2. Apply scripts/activation/tutor-intake.sql once through the hosted tracked migration service. Confirm private table denial, service-only submission, current membership checks and detail view audit. Do not run the rehearsal bootstrap on the hosted database.
3. Deploy unipathway-tutor-apply with the shared modules and supabase/config.toml. Configure server-only TURNSTILE_SECRET_KEY, TURNSTILE_ALLOWED_HOSTNAMES and ENQUIRY_QUOTA_PEPPER of at least 32 characters. Keep the pepper stable. Confirm service credentials are supplied only on the server. Set UNIPATHWAY_TUTOR_INTAKE_ENABLED=true after verification.
4. Configure the matching public VITE_TURNSTILE_SITE_KEY and VITE_UNIPATHWAY_TUTOR_INTAKE_ENABLED=true, rebuild and publish. Verify synthetic submission, returned UP reference, private retrieval and proposal on the intended centre. Check revoked and other-centre sessions cannot read. Remove the synthetic application through an approved data operation. Disable the server switch first to pause intake, then turn off the build switch and rebuild. Retain existing records securely.

## Review process

Open /office/recruitment and choose Find applications. Search by subject, skill, day, format, reference, name, email or phone. The same-email flag is a reconciliation prompt within this register only. Opening a detailed form is logged. The CV is inert text. CV matching uses local keyword aliases and selected subjects. It does not verify qualifications, interpret negation or make employment decisions. Read the full CV and reconcile teaching and industry experience, equipment, start date, hour limits and other commitments.

HR can save one current proposal per application using declared options and a manually entered, internally approved pay range. Tuition uses 45 minutes and professional sessions use 90 minutes. Remote quotes use 60 minutes for comparison. No institutional tariff is seeded. Saving replaces the previous proposal. It does not assign a learner, book a shift, certify qualifications, issue a contract or send a message. Status changes record workflow progress only.

## Rehearsal

Run node scripts/test-tutor-intake.mjs and the tutor-application Vitest suite. For the Playwright tutor-application suite use the synthetic browser test environment with the tutor build switch enabled and the synthetic endpoint unipathway-browser-ci.invalid. The browser test blocks external requests and supplies a simulated challenge. It does not verify real Turnstile or hosted receipt delivery.
