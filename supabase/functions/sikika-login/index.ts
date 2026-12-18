const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-region",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
};

function reply(data: object, status = 200) {
  return Response.json(data, { headers, status });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers, status: 204 });
  if (request.method !== "POST") return reply({ code: "method_not_allowed" }, 405);

  const input = await request.json().catch(() => null);
  const username = typeof input?.username === "string" ? input.username.trim() : "";
  const password = typeof input?.password === "string" ? input.password : "";
  const portal = input?.portal ?? "pelanggan";
  if (!/^[a-zA-Z0-9_]{3,30}$/.test(username) || !password ||
    (portal !== "pelanggan" && portal !== "pengelola")) {
    return reply({ code: "invalid_credentials" }, 400);
  }

  const projectUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!projectUrl || !serviceKey || !anonKey) return reply({ code: "login_unavailable" }, 503);

  try {
    const lookup = await fetch(`${projectUrl}/rest/v1/rpc/sikika_auth_email_username`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ p_username: username, p_portal: portal }),
    });
    if (!lookup.ok) return reply({ code: "login_unavailable" }, 503);
    const email = await lookup.json();

    const login = await fetch(`${projectUrl}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email: email || "username-tidak-ada@sikika.invalid", password }),
    });
    if (login.status === 429) return reply({ code: "over_request_rate_limit" }, 429);
    if (login.status >= 500) return reply({ code: "login_unavailable" }, 503);
    const result = await login.json();
    if (!email || !login.ok) {
      const code = email && result.error_code === "email_not_confirmed"
        ? "email_not_confirmed"
        : "invalid_credentials";
      return reply({ code }, 400);
    }
    return reply({ access_token: result.access_token, refresh_token: result.refresh_token });
  } catch {
    return reply({ code: "login_unavailable" }, 503);
  }
});
