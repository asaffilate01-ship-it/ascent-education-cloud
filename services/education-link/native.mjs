// Supply a dedicated PostgreSQL connection owned by one institution and centre.
// Keep this schema outside exposed PostgREST schemas.
import { createHash } from "node:crypto";
const ok = (value) => {
  if (!value) throw Error("Private education binding refused");
};
const uid = (x) =>
  typeof x === "string" &&
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(x);
const hash = (x) =>
  createHash("sha256").update(JSON.stringify(x)).digest("hex");
export async function nativeStore(db, worker, { install = false } = {}) {
  const exec = (sql) => (db.exec ? db.exec(sql) : db.query(sql));
  const { org, tenant } = worker.scope();
  const query = async (sql, args = []) => (await db.query(sql, args)).rows;
  const one = async (...a) => (await query(...a))[0];
  if (install) {
    await exec(`BEGIN;
 CREATE SCHEMA education_private;
 REVOKE ALL ON SCHEMA education_private FROM PUBLIC;
 CREATE TABLE education_private.binding(singleton boolean primary key check(singleton),org text not null,tenant uuid not null);
 CREATE TABLE education_private.drafts(release uuid primary key,course uuid not null,revision bigint not null,digest text not null,title text not null,content jsonb not null,imported timestamptz not null default now(),unique(course,revision));
 CREATE TABLE education_private.results(id uuid primary key,release uuid references education_private.drafts not null,subject uuid not null,kind text not null,value jsonb not null,unit int not null,queued timestamptz,received timestamptz);
 CREATE TABLE education_private.cases(id uuid primary key,owner_id uuid not null,source_id uuid not null unique,thread uuid unique,phase text not null,revision int not null,due timestamptz not null);
 CREATE TABLE education_private.history(id uuid primary key,case_id uuid references education_private.cases not null,actor uuid not null,action text not null,evidence uuid not null,at timestamptz not null default now(),fingerprint text not null);
 CREATE UNIQUE INDEX mail_receipt ON education_private.history(evidence) WHERE action='mail';
 REVOKE ALL ON ALL TABLES IN SCHEMA education_private FROM PUBLIC;`);
    try {
      await query("insert into education_private.binding values(true,$1,$2)", [
        org,
        tenant,
      ]);
      for (const name of ["binding", "drafts", "results", "cases", "history"]) {
        await exec(`ALTER TABLE education_private.${name} ENABLE ROW LEVEL SECURITY;
 ALTER TABLE education_private.${name} FORCE ROW LEVEL SECURITY;
 CREATE POLICY local_only ON education_private.${name} TO CURRENT_USER USING (true) WITH CHECK (true);`);
      }
      await exec("COMMIT");
    } catch (e) {
      await exec("ROLLBACK");
      throw e;
    }
  }
  async function bound() {
    const b = await one("select org,tenant from education_private.binding");
    ok(
      b?.org === org && b.tenant === tenant && worker.scope().tenant === tenant,
    );
  }
  await bound();
  async function sync({ importDrafts = true } = {}) {
    await bound();
    let imported = 0,
      queued = 0,
      received = 0,
      held = 0;
    const courses = new Set();
    for (const row of importDrafts ? worker.inbox().sort((a,b)=>b.revision-a.revision) : []) {
      if (courses.has(row.course)) continue;
      courses.add(row.course);
      if (row.stage !== "approved") continue;
      const body = worker.read(row.id);
      // Verify the original wire digest before converting flat, pinned lessons.
      const ms = worker.verifyDraft(row, body);
      if (ms) {
        // A restored SQLite inbox may have lost the latest local revision.
        // A higher sequence number alone cannot reverse a recorded upgrade.
        const prior = await one(
          "select revision,release,content->>'version' as version from education_private.drafts where course=$1 order by revision desc limit 1",
          [row.course],
        );
        if (prior) {
          ok(Number(prior.revision) < row.revision ||
            (Number(prior.revision) === row.revision && prior.release === row.id));
          ok(prior.version === body.version ||
            (body.version.startsWith("MS4-") && prior.version === "MS3-" + body.version.slice(4)));
        }
      }
      const draft = ms ? { ...body, modules: body.modules.map((lesson,i)=>({
        number:i+1, lesson, assets:[]
      })) } : body;
      ok(
        body.title &&
          draft.modules.every((m, i) => m.number === i + 1 && m.lesson) &&
          hash(body) === row.digest,
      );
      const out = await one(
        "insert into education_private.drafts(release,course,revision,digest,title,content) values($1,$2,$3,$4,$5,$6) on conflict(release) do nothing returning release",
        [
          row.id,
          row.course,
          row.revision,
          row.digest,
          body.title,
          JSON.stringify(draft),
        ],
      );
      if (out) imported++;
      else
        ok(
          (
            await one(
              "select digest from education_private.drafts where release=$1 and course=$2 and revision=$3 and content=$4::jsonb",
              [row.id,row.course,row.revision,JSON.stringify(draft)],
            )
          )?.digest === row.digest,
        );
    }
    for (const r of await query(
      "select * from education_private.results where received is null order by queued nulls first,id limit 200",
    )) {
      try {
        worker.record(r.id, r.release, r.subject, r.kind, r.value, r.unit);
        if (worker.confirmed(r.id)) {
          await query(
            "update education_private.results set received=now() where id=$1",
            [r.id],
          );
          received++;
        } else {
          await query(
            "update education_private.results set queued=now() where id=$1",
            [r.id],
          );
          queued++;
        }
      } catch {
        held++;
        await query(
          "update education_private.results set queued=now() where id=$1",
          [r.id],
        );
      }
    }
    return { imported, queued, received, held };
  }
  async function result({ id, release, subject, kind, value, unit }) {
    await bound();
    worker.validate(id, release, subject, kind, value, unit);
    const row = await one(
      "insert into education_private.results(id,release,subject,kind,value,unit) values($1,$2,$3,$4,$5,$6) on conflict(id) do nothing returning id",
      [id, release, subject, kind, JSON.stringify(value), unit],
    );
    if (!row)
      ok(
        await one(
          "select id from education_private.results where id=$1 and release=$2 and subject=$3 and kind=$4 and value=$5::jsonb and unit=$6",
          [id, release, subject, kind, JSON.stringify(value), unit],
        ),
      );
    return !!row;
  }
  // Actor and verified references come only from the host's authenticated service.
  async function staff(actor) {
    await bound();
    ok(
      actor.org === org &&
        actor.tenant === tenant &&
        actor.mfa === true &&
        actor.active === true &&
        uid(actor.id) &&
        ["director", "registrar"].includes(actor.role),
    );
  }
  async function casework(
    actor,
    { id, event, revision, action, evidence, thread = null, due, owner },
  ) {
    await staff(actor);
    ok(
      [id, event, evidence].every(uid) &&
        Number.isSafeInteger(revision) &&
        (!thread || uid(thread)),
    );
    const fingerprint = hash([
      actor.id,
      id,
      event,
      revision,
      action,
      evidence,
      thread,
      due,
      owner,
    ]);
    await query("BEGIN");
    try {
      await query("select pg_advisory_xact_lock(hashtext($1))", [id]);
      const prior = await one(
        "select fingerprint from education_private.history where id=$1",
        [event],
      );
      if (prior) {
        ok(prior.fingerprint === fingerprint);
        await query("COMMIT");
        return false;
      }
      if (action === "open") {
        ok(revision === 0 && Number.isFinite(Date.parse(due)));
        await query(
          "insert into education_private.cases values($1,$2,$3,$4,'enquiry',1,$5)",
          [id, actor.id, evidence, thread, due],
        );
      } else {
        const c = await one(
          "select * from education_private.cases where id=$1 for update",
          [id],
        );
        ok(
          c &&
            c.revision === revision &&
            (c.owner_id === actor.id || actor.role === "director"),
        );
        const transitions = {
          enquiry: ["applied", "closed"],
          applied: ["offer", "declined"],
          offer: ["accepted", "declined"],
          accepted: ["enrolled"],
          enrolled: ["completed"],
          completed: ["closed"],
          declined: ["closed"],
        };
        const admin = ["assign", "followUp", "note", "mail"].includes(action);
        ok(admin || transitions[c.phase]?.includes(action));
        if (action === "mail") ok(thread && thread === c.thread);
        if (action === "assign") ok(actor.role === "director" && uid(owner));
        if (action === "followUp") ok(Number.isFinite(Date.parse(due)));
        await query(
          "update education_private.cases set revision=revision+1,phase=$2,owner_id=$3,due=$4 where id=$1",
          [
            id,
            admin ? c.phase : action,
            action === "assign" ? owner : c.owner_id,
            action === "followUp" ? due : c.due,
          ],
        );
      }
      await query(
        "insert into education_private.history(id,case_id,actor,action,evidence,fingerprint) values($1,$2,$3,$4,$5,$6)",
        [event, id, actor.id, action, evidence, fingerprint],
      );
      await query("COMMIT");
      return true;
    } catch (e) {
      await query("ROLLBACK");
      throw e;
    }
  }
  async function dashboard(actor) {
    await staff(actor);
    return {
      drafts: await query(
        "select distinct on(course) course,revision,release,title,imported from education_private.drafts order by course,revision desc",
      ),
      cases: await query(
        "select *,due<=now() and phase<>'closed' as overdue from education_private.cases where owner_id=$1 or $2 order by due limit 200",
        [actor.id, actor.role === "director"],
      ),
      health: worker.status(),
    };
  }
  async function history(actor, id) {
    await staff(actor);
    return query(
      "select h.* from education_private.history h join education_private.cases c on c.id=h.case_id where c.id=$1 and (c.owner_id=$2 or $3) order by h.at",
      [id, actor.id, actor.role === "director"],
    );
  }
  return { sync, result, casework, dashboard, history };
}
