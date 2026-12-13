/**
 * Lead relay (Cloudflare Worker)
 *
 * The website's quote forms post here instead of straight to Zapier, so the
 * Zapier Catch Hook URL never appears in the site's code or in the browser.
 *
 * Settings (Cloudflare dashboard > Workers > this worker > Settings > Variables):
 *   ZAPIER_HOOK_URL  (Secret)    the Zapier Catch Hook URL. Never commit it.
 *   ALLOWED_ORIGINS  (Variable)  comma-separated site origins allowed to post,
 *                                e.g. "https://example.com,https://www.example.com"
 *   THANK_YOU_URL    (Variable)  optional, where a no-JavaScript form post lands,
 *                                e.g. "https://example.com/thank-you.html"
 *
 * Behaviour:
 *   - Accepts POST as form-urlencoded, multipart or JSON.
 *   - Drops the request silently (fake success) if the honeypot field
 *     "company_website" is filled in, so bots get no signal.
 *   - Rejects posts from origins not in ALLOWED_ORIGINS, oversized bodies,
 *     and posts with neither a phone nor an email.
 *   - Forwards the remaining fields to Zapier as form-urlencoded, the same
 *     shape the site sent before, so the Zap's field mapping is unchanged.
 */

const HONEYPOT_FIELD = "company_website";
const MAX_BODY_BYTES = 16 * 1024;
const MAX_FIELD_CHARS = 4000;

export default {
  async fetch(request, env) {
    const allowed = (env.ALLOWED_ORIGINS || "")
      .split(",")
      .map((s) => s.trim().replace(/\/+$/, ""))
      .filter(Boolean);
    const origin = request.headers.get("Origin") || "";
    const originOk = allowed.includes(origin);
    const cors = originOk
      ? {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Accept",
          "Access-Control-Max-Age": "86400",
          Vary: "Origin",
        }
      : { Vary: "Origin" };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: originOk ? 204 : 403, headers: cors });
    }
    if (request.method !== "POST") {
      return json({ ok: false, error: "method_not_allowed" }, 405, cors);
    }
    // Browsers always send Origin on cross-site POSTs (fetch and plain forms).
    if (!originOk) {
      return json({ ok: false, error: "origin_not_allowed" }, 403, cors);
    }
    if (!env.ZAPIER_HOOK_URL) {
      return json({ ok: false, error: "relay_not_configured" }, 500, cors);
    }

    const declared = Number(request.headers.get("Content-Length") || 0);
    if (declared > MAX_BODY_BYTES) {
      return json({ ok: false, error: "too_large" }, 413, cors);
    }

    let fields;
    try {
      fields = await readFields(request);
    } catch (e) {
      return json({ ok: false, error: "bad_request" }, 400, cors);
    }

    const wantsHtml =
      (request.headers.get("Accept") || "").includes("text/html") &&
      !(request.headers.get("Content-Type") || "").includes("application/json");
    const success = () =>
      wantsHtml && env.THANK_YOU_URL
        ? Response.redirect(env.THANK_YOU_URL, 303)
        : json({ ok: true }, 200, cors);

    // Honeypot filled in: pretend it worked, send nothing.
    if ((fields[HONEYPOT_FIELD] || "").trim() !== "") {
      return success();
    }
    delete fields[HONEYPOT_FIELD];

    const phone = (fields.phone || "").replace(/\D/g, "");
    const email = (fields.email || "").trim();
    if (phone.length < 7 && !email.includes("@")) {
      return json({ ok: false, error: "missing_contact" }, 422, cors);
    }

    const out = new URLSearchParams();
    for (const [k, v] of Object.entries(fields)) {
      out.append(k.slice(0, 100), String(v).slice(0, MAX_FIELD_CHARS));
    }
    out.append("relayReceivedAt", new Date().toISOString());

    const upstream = await fetch(env.ZAPIER_HOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: out.toString(),
    });
    if (!upstream.ok) {
      return json({ ok: false, error: "upstream_failed" }, 502, cors);
    }
    return success();
  },
};

async function readFields(request) {
  const type = request.headers.get("Content-Type") || "";
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) throw new Error("too large");
  const fields = {};
  if (type.includes("application/json")) {
    const data = JSON.parse(raw || "{}");
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("bad json");
    for (const [k, v] of Object.entries(data)) {
      if (v === null || typeof v === "object") continue;
      fields[k] = String(v);
    }
  } else if (type.includes("multipart/form-data")) {
    const form = await new Request("https://x", {
      method: "POST",
      headers: { "Content-Type": type },
      body: raw,
    }).formData();
    for (const [k, v] of form.entries()) {
      if (typeof v === "string") fields[k] = v;
    }
  } else {
    for (const [k, v] of new URLSearchParams(raw)) fields[k] = v;
  }
  return fields;
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}
