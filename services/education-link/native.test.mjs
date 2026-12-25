import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID as uid } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { link } from "./link.mjs";
import { nativeStore } from "./native.mjs";
import { PGlite } from "@electric-sql/pglite";
for (const org of ["unipathway"])
  test(
    org + " private native drafts, durable outcomes and scoped cases",
    async (t) => {
      const dir = mkdtempSync(tmpdir() + "/native-"),
        db = new PGlite();
      const tenant = uid(),
        subject = uid(),
        reviewer = uid(),
        release = uid();
      const body = {
        title: "Private",
        modules: [{ number: 1, lesson: { title: "Workshop" } }],
      };
      const digest = createHash("sha256")
        .update(JSON.stringify(body))
        .digest("hex");
      const item = {
        id: release,
        course: uid(),
        revision: 1,
        digest,
        content: body,
      };
      const w = link(
        {
          org,
          tenant,
          subjects: [subject],
          reviewers: [reviewer],
          origin: "https://private.invalid",
          key: randomBytes(32).toString("hex"),
          expires: "2099-01-01",
          path: dir + "/worker",
        },
        async (_, o) => {
          const { action, data } = JSON.parse(o.body);
          return Response.json({
            org,
            tenant,
            data: action === "pending" ? item : data,
          });
        },
      );
      t.after(async () => {
        w.close();
        await db.close();
        rmSync(dir, { recursive: true, force: true });
      });
      const a = await nativeStore(db, w, { install: true });
      await assert.rejects(
        nativeStore(db, { scope: () => ({ org, tenant: uid() }) }),
      );
      await w.cycle();
      assert.equal((await a.sync()).imported, 0);
      w.decide(release, reviewer, digest, true);
      assert.equal((await a.sync()).imported, 1);
      assert.equal((await a.sync()).imported, 0);
      const row = {
        id: uid(),
        release,
        subject,
        kind: "grade",
        value: 75,
        unit: 1,
      };
      assert.ok(await a.result(row));
      assert.equal(await a.result(row), false);
      await assert.rejects(a.result({ ...row, value: 80 }));
      await assert.rejects(a.result({ ...row, subject: uid() }));
      assert.equal((await a.sync()).queued, 1);
      await w.cycle();
      assert.equal((await a.sync()).received, 1);
      const actor = {
        org,
        tenant,
        mfa: true,
        active: true,
        id: uid(),
        role: "registrar",
      };
      const start = {
        id: uid(),
        event: uid(),
        revision: 0,
        action: "open",
        evidence: uid(),
        thread: uid(),
        due: "2024-01-01T00:00:00Z",
      };
      await assert.rejects(a.casework({ ...actor, mfa: false }, start));
      assert.ok(await a.casework(actor, start));
      assert.equal(await a.casework(actor, start), false);
      assert.equal((await a.dashboard(actor)).cases[0].overdue, true);
      assert.equal(
        (await a.dashboard({ ...actor, id: uid() })).cases.length,
        0,
      );
      const mail = {
        ...start,
        event: uid(),
        revision: 1,
        action: "mail",
        evidence: uid(),
      };
      await assert.rejects(a.casework(actor, { ...mail, thread: uid() }));
      assert.ok(await a.casework(actor, mail));
      await assert.rejects(
        a.casework(actor, { ...mail, event: uid(), revision: 2 }),
      );
      let revision = 2;
      for (const action of [
        "applied",
        "offer",
        "accepted",
        "enrolled",
        "completed",
        "closed",
      ]) {
        assert.ok(
          await a.casework(actor, {
            id: start.id,
            event: uid(),
            revision: revision++,
            action,
            evidence: uid(),
          }),
        );
      }
      assert.equal((await a.history(actor, start.id)).length, 8);
      assert.equal(
        (await a.history({ ...actor, id: uid() }, start.id)).length,
        0,
      );
      assert.equal((await a.dashboard(actor)).cases[0].overdue, false);
      await db.exec("create role unrelated; set role unrelated;");
      await assert.rejects(db.query("select * from education_private.history"));
    },
  );
