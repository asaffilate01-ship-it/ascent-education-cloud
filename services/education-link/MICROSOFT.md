# Private Microsoft package intake
The existing staff SCORM review screen includes a separate local fingerprint check for SCORM 1.2, SCORM 2004, xAPI and cmi5. Select the supplied Private/catalogue.json and an institution-specific learner ZIP. Nothing is uploaded or executed. Assessment archives are rejected.

For authorised server-side draft handling call microsoftDraft(client, tenant, release, catalogueBytes) with the existing education-link instance for the verified centre, a reviewed release ID and the pinned private catalogue. Verify staff membership and MFA before calling. The worker must already have a current approved release with the expected module projection. The helper only returns private draft data. It cannot grant learner access, accept a review or write to a live course. Retain the existing publication policy and native permissions. Do not forward release data or catalogue files to public endpoints.

For this private worker set EDU_MS3_CATALOGUE and EDU_MS4_CATALOGUE to the
respective catalogue.json paths outside Git, or pass the two buffers as
microsoftCatalogues to link(). Keep both for historical reconciliation.
Unrecognised Microsoft projections stop before acknowledgement. Quarantine
the source and reconcile before retry. Keep a single writer per centre.
Run native import only after pending returns null. An interrupted batch can
be replayed using the same release IDs. The stored digest covers the wire
payload before wrapping lessons as numbered modules. The compatible input
is modulesForReview from the private converter, not a generic exchange with
extra assets or questions. Existing results retain their release. Verify
current central clearance separately. A local review never authorises launch.
