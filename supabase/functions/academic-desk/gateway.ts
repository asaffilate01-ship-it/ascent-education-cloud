// One server-configured destination per centre. Never accept an upstream URL from the client.
const brands: string[] = ["unipathway"];
const uuid = "[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}";
const id = new RegExp("^" + uuid + "$");
const read = new RegExp(
  "^/" +
    uuid +
    "(?:/(?:office|timetable|exchange|curriculum|study|payroll|review-batch|series|scorm12|scorm2004|xapi/statements\\?registration=" +
    uuid +
    "))?$",
);
const write = new RegExp(
  "^/" + uuid + "/(?:office|timetable|exchange|assessment|sequence|decisions)$",
);
export async function handle(
  req: Request,
  env: (k: string) => string | undefined,
  send: typeof fetch = fetch,
) {
  const headers = new Headers({
    "cache-control": "no-store",
    vary: "Origin",
    "x-content-type-options": "nosniff",
  });
  const reject = (status = 403) =>
    new Response('{"error":"Unavailable"}', { status, headers });
  try {
    const origin = req.headers.get("origin");
    const bindings = JSON.parse(env("ACADEMIC_DESK_BINDINGS") || "[]");
    if (
      !origin ||
      !bindings.some((x: { origin: string }) => x.origin === origin) ||
      !/^https:\/\/[a-z0-9.-]+$/.test(origin)
    )
      return reject();
    headers.set("access-control-allow-origin", origin);
    headers.set("access-control-allow-methods", "POST, OPTIONS");
    headers.set(
      "access-control-allow-headers",
      "authorization, apikey, content-type, x-client-info, x-supabase-api-version",
    );
    if (req.method === "OPTIONS")
      return new Response(null, { status: 204, headers });
    const token = req.headers.get("authorization");
    if (req.method !== "POST" || !token?.startsWith("Bearer ")) return reject();
    const body = await req.text();
    if (body.length > 512000) return reject(413);
    const { org, tenant, uid, role, path, payload } = JSON.parse(body);
    if (
      !brands.includes(org) ||
      !id.test(tenant) ||
      !id.test(uid) ||
      typeof path !== "string" ||
      path.length > 140
    )
      return reject();
    const post = payload !== undefined;
    if (post ? !write.test(path) : path !== "" && !read.test(path))
      return reject();
    if (path.endsWith("/timetable") && !["tutor","director"].includes(role)) return reject();
    if (path.endsWith("/review-batch") && !["finance", "director"].includes(role))
      return reject();
    const candidates = bindings.filter(
      (b: { origin: string; org: string; tenant: string }) =>
        b.org === org && b.tenant === tenant && b.origin === origin,
    );
    const b = candidates[0];
    if (
      candidates.length !== 1 ||
      !/^https:\/\/[a-z0-9.-]+$/.test(b.service) ||
      !(Date.parse(b.expires) > Date.now())
    )
      return reject();
    const key = env("SUPABASE_ANON_KEY"),
      auth = env("SUPABASE_URL");
    if (!key || !auth) return reject();
    const user = await send(auth + "/auth/v1/user", {
      headers: { authorization: token, apikey: key },
      redirect: "error",
      signal: AbortSignal.timeout(6000),
    });
    if (!user.ok) return reject();
    const u = await user.json();
    const grant = u.app_metadata?.academic_delivery?.[org];
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(part));
    if (
      u.id !== uid ||
      claims.sub !== uid ||
      claims.aal !== "aal2" ||
      !(claims.exp > Date.now() / 1000) ||
      grant?.active !== true ||
      grant.tenant !== tenant ||
      grant.role !== role
    )
      return reject();
    const r = await send(b.service + "/runs" + path, {
      method: post ? "POST" : "GET",
      body: post ? JSON.stringify(payload) : undefined,
      headers: {
        authorization: token,
        "Content-Type": "application/json",
        "X-Experience-API-Version": "1.0.3",
      },
      redirect: "error",
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) return reject(r.status === 409 ? 409 : 403);
    const file =
      /\/(?:series|scorm12|scorm2004)$/.test(path) || path.includes("/xapi/");
    headers.set(
      "content-type",
      file ? "application/octet-stream" : "application/json",
    );
    return new Response(r.body, { headers });
  } catch {
    return reject(503);
  }
}
