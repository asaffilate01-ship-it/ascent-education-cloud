# Native academic workspace

The dashboard opens My programmes only for a signed-in account with an active academic_delivery grant. Each institution uses its own private delivery server and authenticated function. The static shell contains no records or tokens. Its parent sends only responses over a per-dialog message port. Close the dialog before switching accounts.

For commissioning, deploy the academic-desk function with JWT verification enabled. Set ACADEMIC_DESK_BINDINGS to a JSON array with one entry per authorised centre and exact web origin. Keys are org (the same key as the worker), tenant (centre UUID), origin (HTTPS application origin), service (HTTPS origin of that centre's dedicated private delivery server) and expires (ISO timestamp). Never use customer-controlled hosts. The function forwards the session only to the explicitly trusted institution service configured for the same Supabase project. Keep separate bindings and servers for DispatchDeck and Aviation. Do not use the public course creator or share signing keys.

Use a verified MFA test account with server-managed app_metadata.academic_delivery[org] containing active true, tenant, and role. The user ID must match the authenticated assignment in EDU_RUNS. The desk does not grant membership. Test with synthetic accounts before any live use. Check expiry, denied accounts, sign-out, role changes and private downloads. If a binding must be taken offline, remove it, revoke grants and close existing sessions. Keep database and audit records.

Run node --test services/education-link/desk.test.mjs on Node 24. The UI uses the reviewed Omniqora academic delivery desk from PR 289 with a local authenticated transport. Keep the bundled lesson editor, workspace and styles in sync when updating the server.
