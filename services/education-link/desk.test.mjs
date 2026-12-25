import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { handle } from "../../supabase/functions/academic-desk/gateway.ts";
for (const org of ["unipathway"])
  test(org + " delivery routing, MFA, origin and expiry", async () => {
    const uid = randomUUID(),
      tenant = randomUUID(),
      role = "learner",
      origin = "https://staff.invalid";
    const binding = {
      org,
      tenant,
      origin,
      service: "https://centre.invalid",
      expires: "2099-01-01",
    };
    const config = {
      SUPABASE_URL: "https://auth.invalid",
      SUPABASE_ANON_KEY: "test",
    };
    let calls = 0,
      active = true;
    const send = async (url, init) => {
      if (url === config.SUPABASE_URL + "/auth/v1/user")
        return Response.json({
          id: uid,
          app_metadata: {
            academic_delivery: { [org]: { tenant, active, role } },
          },
        });
      assert.ok(url.startsWith(binding.service + "/runs"));
      assert.equal(init.redirect, "error");
      calls++;
      return Response.json({ role, runs: [] });
    };
    const run = (extra = {}, from = origin, aal = "aal2") =>
      handle(
        new Request("https://local.invalid", {
          method: "POST",
          headers: {
            origin: from,
            authorization:
              "Bearer a." +
              Buffer.from(
                JSON.stringify({ sub: uid, exp: Date.now() / 1000 + 600, aal }),
              ).toString("base64url") +
              ".sig",
          },
          body: JSON.stringify({ uid, tenant, role, org, path: "", ...extra }),
        }),
        (k) =>
          k === "ACADEMIC_DESK_BINDINGS"
            ? JSON.stringify([binding])
            : config[k],
        send,
      );
    assert.equal((await run()).status, 200);
    assert.equal(
      (
        await run({
          path: "/" + randomUUID() + "/assessment",
          payload: { action: "view" },
        })
      ).status,
      200,
    );
    assert.equal(
      (await run({ path: "/" + randomUUID() + "/series" })).headers.get(
        "Content-Type",
      ),
      "application/octet-stream",
    );
    for (const bad of [
      { org: "other" },
      { tenant: randomUUID() },
      { uid: randomUUID() },
      { role: "director" },
      { path: "/" + randomUUID() + "/review-batch" },
      { path: "/../settings" },
      { path: "//elsewhere.invalid" },
      { path: "/" + randomUUID() + "/study", payload: {} },
    ])
      assert.equal((await run(bad)).status, 403);
    assert.equal((await run({}, "https://other.invalid")).status, 403);
    assert.equal((await run({}, origin, "aal1")).status, 403);
    active = false;
    assert.equal((await run()).status, 403);
    active = true;
    binding.expires = "2020-01-01";
    assert.equal((await run()).status, 403);
    assert.equal(calls, 3);
  });
