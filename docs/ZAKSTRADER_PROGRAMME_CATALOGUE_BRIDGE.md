# Quantminster draft programme catalogue connection

Internal server-side client: supabase/functions/_shared/zakstrader-programmes.mjs. Validated 11-course v1 manifest, fixed Quantminster origin, dedicated credential, eight-second timeout, response size limit and fail-closed schema. No learner data, user JWT, external URL input, grade, enrolment or payment exchange.

Enable only after the Quantminster provider endpoint is deployed, the institution approves the draft catalogue, and a reviewed authenticated institution-admin server caller is added. The adapter is not yet attached to an admin or student endpoint; never import it into the browser. Server secret names: UNIPATHWAY_ZAKSTRADER_PROGRAMMES_ENABLED (default disabled), ZAKSTRADER_PROGRAMMES_UNIPATHWAY_KEY (unique 64 lowercase hex characters). No key values committed; do not reuse the existing synthetic-market bridge credential. The catalogue remains draft-not-published; staff must review fees and delivery status before advertising.

Tests: src/lib/zakstraderProgrammesBridge.test.ts (Vitest). No production deployment, SSO, data migration or automatic publication in this change.
