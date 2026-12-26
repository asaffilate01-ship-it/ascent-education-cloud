// Entirely synthetic. No live service, accounts or remote database.
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { mkdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { createHash, randomUUID, randomBytes } from "node:crypto";
import { writeFileSync, readFileSync, mkdtempSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { handle } from "../supabase/functions/academic-desk/gateway.ts";

const db = new PGlite({ extensions: { btree_gist } });
const [tenant, lecture, moduleId, tutor, director, run, choice, other] =
  Array.from({ length: 8 }, () => randomUUID());
const key = randomBytes(32).toString("hex");
const root = mkdtempSync(join(tmpdir(), "uni-calendar-"));
let service;
try {
  const constraints = readFileSync(
    "supabase/migrations/20261026000118_schedule_and_staff_followup.sql",
    "utf8",
  ).split("DROP INDEX")[0];
  await db.exec(`create schema extensions;create role anon;create role service_role;create role authenticated;
 create schema auth;
 create function auth.uid() returns uuid language sql as $$ select current_setting('test.actor')::uuid $$;
 create function auth.jwt() returns jsonb language sql as $$ select jsonb_build_object('aal',current_setting('test.aal')) $$;
 create function public.unipathway_institutional_access() returns boolean language sql as $$ select current_setting('test.member')='yes' $$;
 create function public.get_user_tenant_id(uuid) returns uuid language sql as $$ select '${tenant}'::uuid $$;
 create table public.user_roles(user_id uuid,tenant_id uuid,role text);
 create table public.module_staff_eligibility(tenant_id uuid,module_id uuid,user_id uuid,active boolean,approved_by uuid,approved_at timestamptz);
 insert into module_staff_eligibility values('${tenant}','${moduleId}','${tutor}',true,'${director}',now());
 create table public.programmes(id uuid,tenant_id uuid,status text,awarding_body text);
 insert into programmes values('${other}','${tenant}','active','Synthetic');
 create table public.modules(id uuid,tenant_id uuid,lecturer_id uuid,title text default 'English',programme_id uuid default '${other}',status text default 'active');
 create table public.education_staff_credentials(id uuid,tenant_id uuid,staff_id uuid,status text,verified_by uuid,verified_at timestamptz,evidence_reference text,issued_on date,expires_on date);
 insert into education_staff_credentials values('${other}','${tenant}','${tutor}','reviewed','${director}',now(),'Synthetic evidence',current_date,current_date+100);
 create table public.teaching_assignments(tenant_id uuid,lecturer_id uuid,module_id uuid,room_or_link text,cohort_reference text,status text,starts_at timestamptz,ends_at timestamptz);
 create table public.scheduled_lectures(id uuid primary key,tenant_id uuid,module_id uuid,lecturer_id uuid,day_of_week smallint,start_time time,end_time time,room text,effective_from date,effective_until date,recurrence text,is_active boolean,updated_at timestamptz default now());
 ${constraints}
 alter table scheduled_lectures add column academic_year text default '2030',add column semester smallint default 1;
 alter table scheduled_lectures enable row level security;
 grant select,update on scheduled_lectures to authenticated;
 create policy ordinary_access on scheduled_lectures to authenticated using(true) with check(true);
 insert into user_roles values('${tutor}','${tenant}','lecturer'),('${director}','${tenant}','centre_director');
 insert into modules values('${moduleId}','${tenant}','${tutor}');
 insert into scheduled_lectures values('${lecture}','${tenant}','${moduleId}','${tutor}',1,'09:00','09:45','Studio1',current_date+14,current_date+42,'weekly',true);
 `);
  // Rehearse the optional migration with the actual Drizzle driver in a temporary journal.
  const local = drizzle(db);
  const migrationsFolder = join(root, "migrations");
  mkdirSync(join(migrationsFolder, "meta"), { recursive: true });
  const sql = readFileSync("scripts/activation/omniqora-timetable.sql", "utf8");
  const name = "0000_timetable_rehearsal";
  const candidate = join(migrationsFolder, name + ".sql");
  writeFileSync(
    join(migrationsFolder, "meta", "_journal.json"),
    JSON.stringify({
      version: "7",
      dialect: "postgresql",
      entries: [
        { idx: 0, version: "7", when: 1, tag: name, breakpoints: true },
      ],
    }),
  );
  writeFileSync(candidate, sql + "\n--> statement-breakpoint\n select 1/0;");
  await assert.rejects(
    migrate(local, { migrationsFolder }),
    /1\/0|division by zero/,
  );
  assert.equal(
    (await db.query("select to_regnamespace('uni_timetable') is null clean"))
      .rows[0].clean,
    true,
  );
  writeFileSync(candidate, sql);
  await migrate(local, { migrationsFolder });
  await migrate(local, { migrationsFolder });
  const state = (
    await db.query(`select
  (select count(*)::int from drizzle.__drizzle_migrations) migrations,
  (select count(*)::int from uni_timetable.binding) bindings,
  (select count(*)::int from scheduled_lectures) preserved,
  (select count(*)::int from pg_policies where tablename='scheduled_lectures' and permissive='RESTRICTIVE') guards,
  has_table_privilege('authenticated','uni_timetable.review','insert') direct_insert,
  has_function_privilege('anon','public.uni_timetable_exchange(uuid,uuid,uuid,uuid,uuid,text,jsonb)','execute') anonymous`)
  ).rows[0];
  assert.deepEqual(state, {
    migrations: 1,
    bindings: 0,
    preserved: 1,
    guards: 3,
    direct_insert: false,
    anonymous: false,
  });
  console.log(
    "Drizzle rollback, clean retry, re-run, empty installation and existing lecture preservation passed",
  );
  await db.exec(`
 insert into uni_timetable.binding values('${run}','${tenant}','${lecture}','${moduleId}','${tutor}','${director}',true,now()+interval '5 days',sha256(convert_to('${key}','UTF8')),gen_random_uuid(),'${other}');
 insert into uni_timetable.choice values('${choice}','${run}',2,'11:00','Studio2',current_date,current_date+50,gen_random_uuid(),now()+interval '1 day',true);
 set test.member='yes';set test.aal='aal2';`);
  const read = { action: "read" };
  async function rpc(role, command = read, secret = key, scope = tenant) {
    await db.exec(
      `set role authenticated;set test.actor='${role === "director" ? director : tutor}';set request.headers='{"x-uni-timetable":"${secret}"}'`,
    );
    try {
      return (
        await db.query(
          "select public.uni_timetable_exchange($1,$2,$3,$4,$5,$6,$7) result",
          [run, scope, lecture, tutor, director, role, JSON.stringify(command)],
        )
      ).rows[0].result;
    } finally {
      await db.exec("reset role");
    }
  }
  await assert.rejects(rpc("director", read, "wrong"));
  await assert.rejects(rpc("director", read, key, other));
  await db.exec("set test.aal='aal1'");
  await assert.rejects(rpc("director"));
  await db.exec("set test.aal='aal2';set test.member='no'");
  await assert.rejects(rpc("tutor"));
  await db.exec("set test.member='yes'");
  await db.exec("set role authenticated");
  assert.equal(
    (await db.query("update scheduled_lectures set room='Other' returning id"))
      .rows.length,
    0,
  );
  await db.exec("reset role;update module_staff_eligibility set active=false");
  await assert.rejects(rpc("tutor"), /Eligibility/);
  await db.exec("update module_staff_eligibility set active=true");
  for (const blocked of [
    "update modules set status='draft'",
    "update programmes set status='draft'",
    "update programmes set awarding_body='UNIPATHWAY_DRAFT'",
    "update education_staff_credentials set verified_by=staff_id",
    "update education_staff_credentials set evidence_reference=' '",
    "update education_staff_credentials set expires_on=current_date+30",
    "update education_staff_credentials set id=gen_random_uuid()",
  ]) {
    await db.exec("begin;" + blocked);
    await assert.rejects(rpc("tutor"));
    await db.exec("rollback");
  }
  console.log(
    "Draft programmes, private modules, wrong, self-approved and short-lived credential holds passed",
  );
  const version = (await rpc("tutor")).version;
  const proposal = {
    action: "propose",
    id: randomUUID(),
    version,
    choice,
    expected: (await rpc("tutor")).choices[0],
  };
  await assert.rejects(rpc("director", proposal));
  const proposed = (await rpc("tutor", proposal)).history[0].proposed;
  await assert.rejects(rpc("tutor", { ...proposal, id: randomUUID() }));
  const approve = {
    action: "approve",
    id: proposal.id,
    reason: "Confirmed by director",
    expected: proposed,
  };
  await assert.rejects(rpc("tutor", approve));
  await assert.rejects(
    rpc("director", { ...approve, expected: { ...proposed, room: "Other" } }),
  );
  await db.exec(
    `insert into scheduled_lectures values(gen_random_uuid(),'${tenant}',gen_random_uuid(),gen_random_uuid(),2,'11:30','12:15','Studio2',current_date+14,current_date+42,'weekly',true)`,
  );
  await assert.rejects(rpc("director", approve), /Schedule conflict/);
  await db.exec(`delete from scheduled_lectures where id<>'${lecture}';
 insert into teaching_assignments select '${tenant}',gen_random_uuid(),gen_random_uuid(),'Studio2','X','confirmed',d+interval '6 hour',d+interval '7 hour' from generate_series(current_date+14,current_date+42,interval '1 day') d where extract(isodow from d)=2`);
  await assert.rejects(rpc("director", approve), /Dated booking conflict/);
  await db.exec(
    `delete from teaching_assignments;update scheduled_lectures set updated_at=clock_timestamp(),room='Studio3'`,
  );
  assert.equal((await rpc("director")).history[0].state, "stale");
  await assert.rejects(rpc("director", approve));
  const next = {
    ...proposal,
    id: randomUUID(),
    version: (await rpc("tutor")).version,
  };
  await rpc("tutor", next);
  await rpc("director", {
    action: "decline",
    id: next.id,
    reason: "Recheck staffing",
  });
  assert.equal((await rpc("tutor")).history[0].state, "declined");
  const last = { ...next, id: randomUUID() };
  await rpc("tutor", last);
  await rpc("tutor", {
    action: "withdraw",
    id: last.id,
    reason: "Change of availability",
  });
  assert.equal((await rpc("director")).history[0].state, "withdrawn");
  console.log(
    "Database role, MFA, stale, duplicate, room, dated conflict, decline and withdrawal checks passed",
  );
  const sweep = async () =>
    (await db.query("select uni_timetable.reconcile() n")).rows[0].n;
  await db.exec("set role authenticated");
  await assert.rejects(sweep());
  await db.exec("reset role");
  await rpc("tutor", { ...next, id: randomUUID() });
  assert.equal(await sweep(), 0);
  await db.exec("update uni_timetable.choice set enabled=false");
  assert.equal(await sweep(), 1);
  assert.equal(await sweep(), 0);
  await db.exec("update uni_timetable.choice set enabled=true");
  assert.equal((await rpc("director")).history[0].state, "stale");
  assert.equal((await rpc("tutor")).current.room, "Studio3");
  console.log(
    "Owner-only reconciliation, withdrawal of evidence and repeated sweep passed",
  );
  async function lifecycle(call) {
    // Exercise the original timetable constraints in addition to the extended short-class fixture.
    const schema = readFileSync(
      "supabase/migrations/20260317154315_94fbaf03-26d2-487b-809b-6a2c1e3208c3.sql",
      "utf8",
    );
    const limits = schema
      .slice(
        schema.indexOf("CONSTRAINT valid_duration"),
        schema.indexOf(");\n\n-- Conflict prevention"),
      )
      .trim()
      .replace(",\n  CONSTRAINT", ", ADD CONSTRAINT");
    await db.exec(`delete from uni_timetable.review;delete from scheduled_lectures;
      alter table scheduled_lectures alter column is_active set default true, alter column recurrence set default 'weekly',
        add check(day_of_week between 1 and 5), add ${limits};
      insert into uni_timetable.draft values('${run}',current_date+9,current_date+32,'Group A','2030',2);
      update uni_timetable.choice set operation='create',starts='09:30';`);
    const execute = async (operation) => {
      const snapshot = await call("tutor");
      const option = snapshot.choices[0];
      assert.equal(option?.operation, operation);
      const command = {
        action: "propose",
        version: snapshot.version,
        id: randomUUID(),
        choice,
        expected: option,
      };
      await assert.rejects(
        rpc("tutor", {
          ...command,
          expected: { ...option, operation: "unexpected" },
        }),
      );
      await call("tutor", command);
      if (operation === "create")
        assert.equal(
          (await db.query("select * from scheduled_lectures")).rows.length,
          0,
        );
      const decision = {
        action: "approve",
        id: command.id,
        reason: "Centre verified change",
        expected: option,
      };
      const result = await call("director", decision);
      assert.equal(result.receipt.state, "approved");
      assert.equal((await call("director", decision)).version, result.version);
      return result.current;
    };
    const created = await execute("create");
    assert.equal(created.active, true);
    assert.equal(created.minutes, 90);
    assert.equal(created.cohort, "Group A");
    await db.exec(`update scheduled_lectures set effective_from=current_date-10,updated_at=clock_timestamp(),
      day_of_week=case when extract(isodow from now() at time zone 'Asia/Karachi')=1 then 3 else 1 end;
      update uni_timetable.choice set operation='move',starts='10:30';`);
    const moved = await execute("move");
    assert.equal(moved.start, "10:30");
    assert.equal(
      moved.from,
      (
        await db.query(
          "select ((now() at time zone 'Asia/Karachi')::date+1)::text d",
        )
      ).rows[0].d,
    );
    await db.exec("update uni_timetable.choice set operation='cancel'");
    const cancelled = await execute("cancel");
    assert.equal(cancelled.active, false);
    assert.equal((await call("tutor")).choices.length, 0);
    assert.equal(
      (await db.query("select * from scheduled_lectures")).rows.length,
      1,
    );
    console.log(
      "Original teaching limits, new class, mid-term move, cancellation and exact replay passed",
    );
  }
  if (process.argv[2]) {
    const base = resolve(process.argv[2]);
    const { delivery } = await import(
      join(base, "delivery/private-service.mjs")
    );
    const { rehearsalStaff } = await import(
      join(base, "delivery/operations.mjs")
    );
    const { pack, pathwaysFor } = await import(
      join(base, "curriculum/pilots.mjs")
    );
    const org = "unipathway",
      origin = "https://school.invalid",
      auth = "https://auth.invalid",
      host = "https://service.invalid";
    const staff = {
      ...Object.fromEntries(
        Object.keys(rehearsalStaff).map((k) => [k, randomUUID()]),
      ),
      tutor,
      director,
    };
    const window = {
      verified: true,
      from: Date.now(),
      until: Date.now() + 60 * 86400000,
    };
    const config = {
      org,
      tenant,
      path: join(root, "private.sqlite"),
      publicKey: "fake",
      auth,
      timetableKey: key,
      planning: {
        rooms: [
          { ...window, id: "Studio2", capacity: 15, modes: ["classroom"] },
        ],
        availability: { [tutor]: [window] },
      },
      runs: {
        [run]: {
          staff,
          market: "PK",
          seats: 12,
          scheduleLecture: lecture,
          registration: randomUUID(),
          plan: pathwaysFor(org)[0].id,
        },
      },
    };
    const { project } = await import(join(base, "education/connector.mjs"));
    const studioTenant = randomUUID(),
      registration = config.runs[run].registration;
    Object.assign(config, {
      releaseDir: root,
      studioTenant,
      origin,
      service: host,
    });
    const exchange = { course: randomUUID(), revision: 1 };
    config.runs[run].exchange = exchange;
    const payloadText = JSON.stringify(
      project(pack(config.runs[run].plan, org), org),
    );
    const event = randomUUID(),
      reviewer = randomUUID();
    const common = {
      institution: org,
      ...exchange,
      event_id: event,
      fingerprint: createHash("sha256").update(payloadText).digest("hex"),
    };
    const expires = new Date(Date.now() + 3600000).toISOString();
    const evidence = {
      org,
      tenant,
      origin,
      service: host,
      studioTenant,
      registration,
      run,
      payloadText,
      revoked: false,
      issued: new Date(Date.now() - 1000).toISOString(),
      expires,
      bindings: [{ org, tenant, origin, service: host, expires }],
      reviewers: [
        {
          subject: reviewer,
          tenant_id: studioTenant,
          institution: org,
          mfa: true,
        },
      ],
      grants: Object.entries(staff).map(([role, user_id]) => ({
        org,
        tenant,
        role,
        user_id,
        active: true,
        mfa: true,
      })),
      central: [
        {
          ...common,
          tenant_id: studioTenant,
          independent: true,
          acknowledged: true,
          author: randomUUID(),
          reviewer,
        },
      ],
      inbox: [{ ...common, state: "pending_local_review" }],
      local: {
        reviewer: staff.reviewer,
        registration,
        decision: randomUUID(),
        approved: true,
        event,
      },
    };
    const publishFixture = (revoked) =>
      writeFileSync(
        join(root, run + ".json"),
        JSON.stringify({ ...evidence, revoked }),
        { mode: 0o600 },
      );
    publishFixture(false);
    const token = (role) =>
      "Bearer test." +
      Buffer.from(
        JSON.stringify({
          aal: "aal2",
          sub: staff[role],
          exp: Date.now() / 1000 + 600,
        }),
      ).toString("base64url") +
      "." +
      role;
    let drop = false;
    async function send(url, init) {
      const headers = new Headers(init.headers),
        role = headers.get("authorization").split(".").at(-1);
      if (url === auth + "/auth/v1/user")
        return Response.json({
          id: staff[role],
          factors: [{ status: "verified" }],
          app_metadata: {
            academic_delivery: { [org]: { role, tenant, active: true } },
          },
        });
      if (url.startsWith(host + "/runs"))
        return service.handle({ ...init, path: url.slice(host.length) });
      assert.equal(url, auth + "/rest/v1/rpc/uni_timetable_exchange");
      const p = JSON.parse(init.body);
      assert.deepEqual(
        [p.p_run, p.p_lecture, p.p_tutor, p.p_director, p.p_role],
        [run, lecture, tutor, director, role],
      );
      const result = await rpc(
        role,
        p.p_command,
        headers.get("x-uni-timetable"),
        p.p_tenant,
      );
      if (drop && p.p_command.action === "approve") {
        drop = false;
        throw Error("Synthetic lost response");
      }
      return Response.json(result);
    }
    service = delivery(config, send);
    let revision = 0;
    for (const [role, action, payload] of [
      ["author", "draft", {}],
      [
        "reviewer",
        "review",
        {
          rights: "R",
          accuracy: "A",
          assessment: "B",
          accessibility: "C",
          mapping: "D",
        },
      ],
      [
        "registrar",
        "enrol",
        {
          route: "adult",
          consent: "a",
          eligibility: "b",
          supportReview: "c",
          tutorCheck: "d",
        },
      ],
      [
        "finance",
        "budget",
        {
          currency: "PKR",
          minor: 100,
          authority: "grant",
          provider: "centre",
          offer: "adult",
          period: "2026",
        },
      ],
    ]) {
      const response = await service.handle({
        method: "POST",
        path: "/runs/" + run + "/decisions",
        headers: { authorization: token(role) },
        body: JSON.stringify({
          action,
          request: randomUUID(),
          revision: revision++,
          payload: { ...payload, reason: "Synthetic evidence" },
        }),
      });
      assert.equal(response.status, 200, action);
    }
    const env = {
      SUPABASE_ANON_KEY: "fake",
      SUPABASE_URL: auth,
      ACADEMIC_DESK_BINDINGS: JSON.stringify([
        { org, tenant, origin, service: host, expires: "2099-01-01" },
      ]),
    };
    async function call(role, payload, status = 200) {
      const res = await handle(
        new Request("https://gateway.invalid", {
          method: "POST",
          headers: { origin, authorization: token(role) },
          body: JSON.stringify({
            org,
            tenant,
            uid: staff[role],
            role,
            path: "/" + run + "/timetable",
            payload,
          }),
        }),
        (k) => env[k],
        send,
      );
      assert.equal(res.status, status, role + " " + payload?.action);
      return res.json();
    }
    await call("learner", undefined, 403);
    const pending = { ...next, id: randomUUID() };
    assert.equal((await call("tutor", pending)).receipt.state, "pending");
    const decision = {
      action: "approve",
      id: pending.id,
      reason: "Verified all weekly dates",
    };
    publishFixture(true);
    await call("director", decision, 409);
    publishFixture(false);
    await db.exec("update education_staff_credentials set status='expired'");
    await call("director", decision, 409);
    await db.exec("update education_staff_credentials set status='reviewed'");
    config.runs[run].seats = 16;
    await call("director", decision, 409);
    config.runs[run].seats = 12;
    drop = true;
    await call("director", decision, 409);
    service.close();
    service = delivery(config, send);
    const recovered = await call("tutor");
    assert.equal(recovered.history[0].state, "approved");
    assert.equal(recovered.current.room, "Studio2");
    assert.equal(
      (await call("director", decision)).receipt.version,
      recovered.version,
    );
    await call("director", { ...decision, reason: "Changed decision" }, 409);
    await lifecycle(call);
    await db.exec("delete from user_roles where role='centre_director'");
    await call("director", undefined, 409);
    console.log(
      "Two-way gateway, private service, capacity, lost acknowledgement, restart, replay and revocation passed",
    );
  }
  const final = { ...next, id: randomUUID() };
  if (!process.argv[2]) {
    await rpc("tutor", final);
    const yes = { ...approve, id: final.id };
    const first = await rpc("director", yes);
    assert.equal(first.receipt.state, "approved");
    assert.equal(first.current.room, "Studio2");
    assert.equal(first.version, (await rpc("director", yes)).version);
    await assert.rejects(rpc("director", { ...yes, action: "decline" }));
    await lifecycle(rpc);
    console.log(
      "Committed approval, exact replay and conflicting decision checks passed",
    );
  }
} catch (e) {
  console.error(e.message, e.position, e.stack?.split("\n").slice(1, 4));
  process.exitCode = 1;
} finally {
  service?.close();
  await db.close();
  rmSync(root, { recursive: true, force: true });
}
