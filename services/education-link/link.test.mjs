import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { link } from "./link.mjs";
for (const org of ["unipathway"])
  test(
    org + " stages, retries, validates grants and holds conflicts",
    async (t) => {
      const dir = mkdtempSync(tmpdir() + "/link-");
      const tenant = randomUUID(),
        subject = randomUUID(),
        reviewer = randomUUID(),
        id = randomUUID(),
        course = randomUUID(),
        content = { modules: [{ title: "Example" }] };
      const config = {
        org,
        tenant,
        subjects: [subject],
        reviewers: [reviewer],
        origin: "https://example.invalid",
        path: dir + "/db",
        expires: "2099-01-01",
        key: randomBytes(32).toString("hex"),
      };
      let event = {
          id,
          course,
          revision: 1,
          content,
          digest: createHash("sha256")
            .update(JSON.stringify(content))
            .digest("hex"),
        },
        fail = true;
      const sent = new Set();
      const fake = async (url, options) => {
        const { action, data } = JSON.parse(options.body);
        assert.equal(url, config.origin + "/api/education/v2");
        if (action === "ack" && fail) {
          fail = false;
          throw Error("offline");
        }
        if (action === "event") sent.add(data.id);
        return Response.json({
          org,
          tenant,
          data: action === "pending" ? event : data,
        });
      };
      let c = link(config, fake);
      t.after(() => {
        c.close();
        rmSync(dir, { recursive: true, force: true });
      });
      assert.equal((await c.cycle()).failures, 1);
      assert.throws(() => c.read(id));
      assert.throws(() => c.decide(id, subject, event.digest, true));
      c.close();
      c = link(config, fake);
      assert.equal((await c.cycle()).failures, 0);
      assert.equal(c.inbox().length, 1);
      c.decide(id, reviewer, event.digest, true);
      assert.deepEqual(c.read(id), content);
      const key = randomUUID();
      for (let i = 0; i < 2; i++) c.record(key, id, subject, "grade", 81, 1);
      assert.throws(() => c.record(key, id, subject, "grade", 82, 1));
      assert.throws(() =>
        c.record(randomUUID(), id, randomUUID(), "attendance", "present", 1),
      );
      assert.throws(() => c.record(randomUUID(), id, subject, "grade", 101, 1));
      event = { ...event, id: randomUUID() };
      assert.equal((await c.cycle()).failures, 1);
      assert.equal(sent.size, 2);
      assert.throws(() => link({ ...config, tenant: randomUUID() }, fake));
    },
  );
