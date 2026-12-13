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

    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_KEY;
    if (!url || !key) return json({ error: "The waitlist is not configured yet." }, 500);

    const res = await fetch(`${url}/rest/v1/waitlist`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({ email, role, wants: wants || null }),
    });

    // 409 means the email is already on the list (unique constraint). Treat as success.
    if (res.ok || res.status === 409) return json({ ok: true });
    return json({ error: "Could not save your signup. Try again in a minute." }, 502);
  },
};
