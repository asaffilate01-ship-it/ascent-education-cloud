import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const db = new PGlite();
const source = await readFile(
  new URL("../docs/sql-drafts/tuition-fulfilment.sql", import.meta.url),
  "utf8",
);
const pakistan = source.includes("public.tuition_enrolments");
const [org, offer, course, subject, student, reviewer, bill, second, pupil] =
  Array.from({ length: 9 }, () => "'" + crypto.randomUUID() + "'");
try {
  await db.exec(`create role anon;create role authenticated;
 create schema learning_private;
 create function learning_private.role_for(uuid,uuid) returns text language sql as $$select 'learner'::text$$;
 create table public.courses(id uuid,is_published boolean);
 create table public.billing_invoices(id uuid,organisation_id uuid,status text,currency text,total_pence int,paid_at timestamptz,provider_reference text,kind text,subscription_id uuid);
 create table public.billing_subscriptions(id uuid,organisation_id uuid,status text,currency text,seats int,current_period_end date);
 create table public.enrollments(id uuid default gen_random_uuid(),organisation_id uuid,user_id uuid,course_id uuid,assignment_source text,status text default 'assigned');
 create table public.user_roles(tenant_id uuid,user_id uuid,role text);
 create table public.invoices(id uuid,tenant_id uuid,student_id uuid,status text,amount numeric,paid numeric,sponsor_amount numeric);
 create table public.payments(tenant_id uuid,invoice_id uuid,amount numeric,status text,verified_by uuid);
 create table public.school_tuition_tracks(id uuid,tenant_id uuid,active boolean,launch_phase int);
 create table public.school_tuition_subjects(id uuid,tenant_id uuid,track_id uuid,active boolean);
 create table public.tuition_enrolments(id uuid default gen_random_uuid(),tenant_id uuid,student_id uuid,track_id uuid,subject_ids uuid[],fee_pkr numeric,starts_on date,ends_on date,status text);
 insert into public.school_tuition_tracks values(${course},${org},true,1);
 insert into public.school_tuition_subjects values(${subject},${org},${course},true);
 insert into public.courses values(${course},true);`);
  await db.exec(source);
  await db.exec(`insert into tuition_delivery.offers(id,institution,destination,capacity,amount_minor,starts_on,ends_on,subject_ids,enabled)
 values(${offer},${org},${course},1,10000,current_date,current_date+30,array[${subject}::uuid],true)`);
  for (const [invoice, user] of [
    [bill, student],
    [second, pupil],
  ]) {
    await db.exec(`insert into tuition_delivery.orders(invoice,offer,learner,approved_by) values(${invoice},${offer},${user},${reviewer});
 insert into public.user_roles values(${org},${user},'student');
 insert into public.invoices values(${invoice},${org},${user},'paid',100,100,0);
 insert into public.payments values(${org},${invoice},100,'pending',${reviewer});
 insert into public.billing_invoices values(${invoice},${org},'open','GBP',10000,now(),${invoice},'one_off',null);`);
  }
  const run = async (invoice) =>
    (await db.query("select tuition_delivery.fulfil(" + invoice + ") id"))
      .rows[0].id;
  await db.exec("set role authenticated");
  await assert.rejects(run(bill), /permission denied/);
  await db.exec("reset role");
  await assert.rejects(run(bill), /Payment not verified/);
  await db.exec(
    "update payments set status='verified'; update billing_invoices set status='paid'; update tuition_delivery.offers set amount_minor=9999",
  );
  await assert.rejects(run(bill), /Payment not verified/);
  await db.exec("update tuition_delivery.offers set amount_minor=10000");
  const id = await run(bill);
  assert.ok(id);
  assert.equal(await run(bill), id);
  await assert.rejects(run(second), /Capacity reached/);
  assert.equal(
    (await db.query("select * from tuition_delivery.events")).rows.length,
    1,
  );
  assert.equal(
    (
      await db.query(
        "select * from " + (pakistan ? "tuition_enrolments" : "enrollments"),
      )
    ).rows.length,
    1,
  );
  console.log("Payment, access, amount, capacity and replay checks passed");
} finally {
  await db.close();
}
