import assert from "node:assert/strict";
import { createHmac, randomUUID as uuid } from "node:crypto";
// Server-only. Omniqora supplies a scoped service owner and an isolated journal.
// No provider API, inbox, private record, phone registration or checkout is opened.
export const product = "unipathways";
export async function runWorker(port) {
  if (
    !port ||
    port.mode !== "synthetic" ||
    port.product !== product ||
    port.live !== false ||
    port.protocol !== "service-v1" ||
    typeof port.enquire !== "function"
  )
    throw Error("Incorrect or active worker binding");
  const inputDefaults = { kind: "text", text: "view menu" };
  let input = inputDefaults;
  const snapshot = {};
  const cfg = { phoneId: "123456789", wabaId: "7777777" };
  const change = {
    field: "messages",
    value: {
      messaging_product: "whatsapp",
      metadata: { phone_number_id: cfg.phoneId },
      messages: [
        {
          type: "text",
          id: "wamid.fixture",
          timestamp: String(Math.floor(Date.now() / 1000)),
          from: "447700900000",
          text: { body: "book a trial" },
        },
      ],
    },
  };
  const entry = { id: cfg.wabaId, changes: [change] };

  const { parseInboundEvents, verifyWebhookSignature } =
    await import("../supabase/functions/_shared/unipathway-whatsapp-ingress.ts");
  const msg = { object: "whatsapp_business_account", entry: [entry] };
  const buf = Buffer.from(JSON.stringify(msg)),
    secret = uuid(),
    signature =
      "sha256=" + createHmac("sha256", secret).update(buf).digest("hex");
  assert.equal(await verifyWebhookSignature(buf, signature, secret), true);
  assert.equal(await verifyWebhookSignature(buf, signature, uuid()), false);
  assert.equal(parseInboundEvents(msg, "1234567891", Date.now()).length, 0);
  input.text = parseInboundEvents(msg, cfg.phoneId, Date.now())[0].body;
  // The source owns the inputs. The server derives the outgoing intent and quote.
  const reply = await port.enquire(input, snapshot);
  assert.equal(reply.action, "trial");
  return reply;
}

// Server entry point for a claimed source event. Only the trusted consumer supplies
// claim() and the bound SDK. Do not expose this as an HTTP handler.
export async function processClaim(port, eventId) {
  const job = port?.binding;
  if (
    !job ||
    job.product !== product ||
    job.protocol !== "service-v1" ||
    job.mode !== "test" ||
    job.live !== false ||
    !job.tenant ||
    !job.scope ||
    !/^\d{3,30}$/.test(job.phoneId) ||
    !/^\d{3,30}$/.test(job.wabaId) ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      eventId,
    )
  )
    throw Error("Test binding required");
  const row = await port.claim(eventId);
  if (
    !row ||
    row.sourceVerified !== true ||
    row.synthetic !== true ||
    row.eventId !== eventId ||
    row.product !== product ||
    row.tenant !== job.tenant ||
    row.scope !== job.scope ||
    row.phoneId !== job.phoneId ||
    row.wabaId !== job.wabaId ||
    !Number.isSafeInteger(row.revision) ||
    row.revision < 0 ||
    typeof row.session !== "string" ||
    !row.session
  )
    throw Error("Unverified source event");
  const ctx = { eventId, session: row.session, revision: row.revision };
  const api = port.owner;
  if (row.stopped === true)
    return api.enquire(ctx, { kind: "text", text: "STOP" });
  if (row.stopped !== false || row.human !== false || row.consent !== true)
    return api.pause(ctx);
  const { parsePrivateInbox } =
    await import("../src/lib/privateWhatsAppInbox.ts");
  if (!["centre_director", "admissions_admin"].includes(row.role))
    throw Error("Admissions access required");
  const inbox = parsePrivateInbox(row.inbox, {
    tenant: job.tenant,
    actor: row.actor,
    role: row.role,
  });
  const item = inbox?.items.find((x) => x.id === eventId);
  if (!inbox?.enabled || !item) throw Error("Admissions request unavailable");
  if (item.kind === "opt_out")
    return api.enquire(ctx, { kind: "text", text: "STOP" });
  const allowed = ["course", "booking", "support"];
  if (!allowed.includes(row.intent)) return api.pause(ctx);
  const prompts = {
    menu: "view menu",
    order: "order pickup",
    payment: "payment link",
    course: "admissions courses",
    booking: "book a trial",
    vehicle: "vehicle fault",
    callback: "call me back",
    support: "support",
  };
  return api.enquire(ctx, { kind: "text", text: prompts[row.intent] });
}
