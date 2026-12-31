import {microsoftIndex, configuredCatalogues} from './microsoft.mjs';
// Server-only. Call through a trusted local staff backend, never from client input.
import { DatabaseSync } from "node:sqlite";
import { createHash, randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
const brands = ["unipathway"];
const uuid = (v) =>
  typeof v === "string" &&
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(v);
const hash = (x) =>
  createHash("sha256").update(JSON.stringify(x)).digest("hex");
const check = (v) => {
  if (!v) throw Error("Education link refused scope, revision or payload");
};
export function link(
  { org, tenant, origin, key, path, subjects = [], reviewers = [], microsoftCatalogues = [], expires },
  send = fetch,
  now = Date.now,
) {
  check(
    brands.includes(org) &&
      uuid(tenant) &&
      /^https:\/\/[a-z0-9.-]+$/.test(origin) &&
      /^[a-f0-9]{64}$/.test(key) &&
      new Set(key).size > 1 &&
      path.startsWith("/") &&
      Date.parse(expires) > now(),
  );
  check(subjects.every(uuid) && reviewers.every(uuid));
  const grants = new Set(subjects),
    staff = new Set(reviewers);
  const verify = microsoftIndex(microsoftCatalogues);
  const db = new DatabaseSync(path);
  const run = (q, ...a) => db.prepare(q).run(...a),
    one = (q, ...a) => db.prepare(q).get(...a);
  function tx(f) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const v = f();
      db.exec("COMMIT");
      return v;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  try {
    db.exec(`PRAGMA journal_mode=WAL;PRAGMA busy_timeout=4000;
 CREATE TABLE IF NOT EXISTS link_scope(slot INTEGER PRIMARY KEY,scope TEXT);
 CREATE TABLE IF NOT EXISTS inbox(id TEXT PRIMARY KEY,course TEXT,revision INTEGER,digest TEXT,content TEXT,stage TEXT,reviewer TEXT,decision_at INTEGER,UNIQUE(course,revision));
 CREATE TABLE IF NOT EXISTS transfers(id TEXT PRIMARY KEY,body TEXT,failures INTEGER DEFAULT 0,due INTEGER DEFAULT 0,sent INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS health(slot INTEGER PRIMARY KEY,checked INTEGER,success INTEGER,failures INTEGER);`);
    const scope = JSON.stringify([org, tenant, origin]);
    run("INSERT OR IGNORE INTO link_scope VALUES(1,?)", scope);
    check(one("SELECT scope FROM link_scope WHERE slot=1").scope === scope);
  } catch (e) {
    db.close();
    throw e;
  }
  async function post(action, data = {}) {
    check(Date.parse(expires) > now());
    const r = await send(origin + "/api/education/v2", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + key,
      },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ org, tenant, action, data }),
    });
    check(r.ok);
    const b = await r.json();
    check(b.org === org && b.tenant === tenant);
    return b.data;
  }
  function verifyContent(course, content, revision) {
    const history = db.prepare(
      "SELECT json_extract(content,'$.version') AS version FROM inbox WHERE course=? AND revision<?",
    ).all(course, revision);
    return verify(course, content, history.map(x => x.version));
  }
  function stage(x) {
    check(
      uuid(x.id) &&
        uuid(x.course) &&
        Number.isSafeInteger(x.revision) &&
        x.revision > 0 &&
        x.content?.modules?.length &&
        x.digest === hash(x.content),
    );
    check(
      !/"(answer|key|markScheme|notes|correct|secret|rubric)"\s*:/.test(
        JSON.stringify(x.content),
      ),
    );
    tx(() => {
      verifyContent(x.course, x.content, x.revision);
      const old = one("SELECT * FROM inbox WHERE id=?", x.id);
      if (old) {
        check(
          old.digest === x.digest &&
            old.course === x.course &&
            old.revision === x.revision,
        );
        return;
      }
      check(
        !one(
          "SELECT id FROM inbox WHERE course=? AND revision>=?",
          x.course,
          x.revision,
        ),
      );
      run(
        "INSERT INTO inbox VALUES(?,?,?,?,?,'review',NULL,NULL)",
        x.id,
        x.course,
        x.revision,
        x.digest,
        JSON.stringify(x.content),
      );
    });
  }
  function enqueue(id, body) {
    check(uuid(id));
    const old = one("SELECT body FROM transfers WHERE id=?", id);
    if (old) check(old.body === JSON.stringify(body));
    else
      run(
        "INSERT INTO transfers(id,body) VALUES(?,?)",
        id,
        JSON.stringify(body),
      );
  }
  function decide(id, reviewer, digest, accept) {
    check(
      staff.has(reviewer) &&
        typeof accept === "boolean" &&
        Date.parse(expires) > now(),
    );
    return tx(() => {
      const row = one("SELECT * FROM inbox WHERE id=? AND stage='review'", id);
      check(
        row &&
          digest === row.digest &&
          !one(
            "SELECT id FROM inbox WHERE course=? AND revision>?",
            row.course,
            row.revision,
          ),
      );
      if (accept) {
        const content = JSON.parse(row.content);
        check(hash(content) === row.digest);
        verifyContent(row.course, content, row.revision);
      }
      const stage = accept ? "approved" : "returned";
      run(
        "UPDATE inbox SET stage=?,reviewer=?,decision_at=? WHERE id=?",
        stage,
        reviewer,
        now(),
        id,
      );
      enqueue(randomUUID(), { release: id, type: "review", value: stage });
      return stage;
    });
  }
  function validate(id, release, subject, type, value, module) {
    check(grants.has(subject) && uuid(id) && Date.parse(expires) > now());
    const row = one(
      "SELECT content FROM inbox WHERE id=? AND stage='approved'",
      release,
    );
    check(
      row &&
        Number.isInteger(module) &&
        module > 0 &&
        module <= JSON.parse(row.content).modules.length,
    );
    const valid = {
      progress: [0, 100],
      grade: [0, 100],
      minutes: [0, 1440],
      attendance: ["present", "absent", "excused"],
      iqa: ["sampled", "confirmed", "returned"],
      completion: ["completed", "withdrawn"],
    };
    check(
      Object.hasOwn(valid, type) &&
        (typeof valid[type][0] === "number"
          ? Number.isFinite(value) && value >= 0 && value <= valid[type][1]
          : valid[type].includes(value)),
    );
  }
  function record(id,release,subject,type,value,module){
    validate(id,release,subject,type,value,module)
    tx(() => enqueue(id, { release, subject, type, value, module }));
  }
  async function cycle(limit = 1) {
    check(Number.isSafeInteger(limit) && limit >= 1 && limit <= 20);
    const seen = new Set();
    let errors = 0, drained = false;
    try {
      while (seen.size < limit) {
        const x = await post("pending");
        if (x === null) {
          drained = true;
          break;
        }
        check(x && !seen.has(x.id));
        stage(x);
        check((await post("ack", { id: x.id, digest: x.digest })).id === x.id);
        seen.add(x.id);
      }
    } catch {
      errors++;
    }
    for (const job of db
      .prepare(
        "SELECT * FROM transfers WHERE sent=0 AND failures<8 AND due<=? ORDER BY rowid LIMIT 50",
      )
      .all(now())) {
      const item = JSON.parse(job.body);
      try {
        check(!item.subject || grants.has(item.subject));
        check((await post("event", { id: job.id, ...item })).id === job.id);
        run("UPDATE transfers SET sent=1 WHERE id=?", job.id);
      } catch {
        errors++;
        run(
          "UPDATE transfers SET failures=failures+1,due=? WHERE id=?",
          now() + Math.min(3600000, 30000 * 2 ** job.failures),
          job.id,
        );
      }
    }
    run(
      "INSERT INTO health VALUES(1,?,?,?) ON CONFLICT(slot) DO UPDATE SET checked=excluded.checked,success=coalesce(excluded.success,health.success),failures=excluded.failures",
      now(),
      errors ? null : now(),
      errors,
    );
    return { ...status(), staged: seen.size, drained };
  }
  function status() {
    return {
      ...one("SELECT checked,success,failures FROM health"),
      ...one(
        "SELECT count(*) pending,count(CASE WHEN failures>=8 THEN 1 END) held FROM transfers WHERE sent=0",
      ),
      review: one("SELECT count(*) n FROM inbox WHERE stage='review'").n,
    };
  }
  return {
    scope:()=>{check(Date.parse(expires)>now());return {org,tenant}},
    verifyDraft: (row, body) => {
      check(Date.parse(expires)>now() && hash(body)===row.digest);
      check(one("SELECT id FROM inbox WHERE course=? AND stage='approved' AND id=? AND revision=? AND digest=? AND NOT EXISTS (SELECT 1 FROM inbox WHERE course=? AND revision>?)",
        row.course,row.id,row.revision,row.digest,row.course,row.revision));
      return verifyContent(row.course,body,row.revision);
    },
    confirmed:(id)=>one("select sent from transfers where id=?",id)?.sent===1,
    validate,
    cycle,
    status,
    record,
    decide,
    retry: (id) =>
      run("UPDATE transfers SET due=0,failures=0 WHERE id=? AND sent=0", id)
        .changes,
    inbox: () =>
      db
        .prepare(
          "SELECT id,course,revision,digest,stage,json_extract(content,'$.version') AS version FROM inbox ORDER BY rowid DESC",
        )
        .all(),
    read: (id, reviewer) => {
      const row = one("SELECT content,stage FROM inbox WHERE id=?", id);
      check(
        Date.parse(expires) > now() &&
          row &&
          (row.stage === "approved" || staff.has(reviewer)),
      );
      return JSON.parse(row.content);
    },
    certificate: async (reference) => {
      check(uuid(reference));
      return post("certificate", { reference });
    },
    close: () => db.close(),
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  process.umask(0o077);
  const e = process.env;
  if (e.EDU_LINK_ENABLED !== "true") throw Error("Link disabled");
  const client = link({
    microsoftCatalogues: configuredCatalogues(e),
    org: e.EDU_ORG,
    tenant: e.EDU_TENANT,
    key: e.EDU_LINK_KEY,
    origin: e.EDU_LINK_ORIGIN,
    path: e.EDU_LINK_DB,
    expires: e.EDU_LINK_EXPIRES,
    subjects: JSON.parse(e.EDU_SUBJECTS || "[]"),
    reviewers: JSON.parse(e.EDU_REVIEWERS || "[]"),
  });
  try {
    do {
      const status = await client.cycle();
      console.log(JSON.stringify(status));
      if (!process.argv.includes("--watch")) {
        if (status.failures || status.held) process.exitCode = 1;
        break;
      }
      await delay(300000);
    } while (true);
  } finally {
    client.close();
  }
}
