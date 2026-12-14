const ROLES = new Set(["founder", "agency", "freelancer", "student", "other"]);

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

export default {
  async fetch(request) {
    if (request.method !== "POST") return json({ error: "Use POST." }, 405);

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "Send valid JSON." }, 400);
    }

    // Honeypot: real people never fill this field, bots do. Pretend success.
    if (body.website) return json({ ok: true });

    const email = String(body.email || "").trim().toLowerCase();
    const role = ROLES.has(body.role) ? body.role : "other";
    const wants = String(body.wants || "").trim().slice(0, 500);

    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ error: "Enter a valid email address." }, 400);
    }

    const url = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
    const key = (process.env.SUPABASE_SERVICE_KEY || "").trim();
    if (!url || !key) return json({ error: "The waitlist is not configured yet." }, 500);

    const headers = {
      apikey: key,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    };
    // New sb_secret_ keys are not JWTs and must go in the apikey header only.
    // Legacy service_role keys are JWTs and also go in Authorization.
    if (!key.startsWith("sb_")) headers.Authorization = `Bearer ${key}`;

    const res = await fetch(`${url}/rest/v1/waitlist`, {
      method: "POST",
      headers,
      body: JSON.stringify({ email, role, wants: wants || null }),
    });

    // 409 means the email is already on the list (unique constraint). Treat as success.
    if (res.ok || res.status === 409) return json({ ok: true });

    console.error("Supabase insert failed:", res.status, await res.text());
    return json({ error: "Could not save your signup. Try again in a minute." }, 502);
  },
};