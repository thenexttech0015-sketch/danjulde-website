import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405);
  }

  const authorization = request.headers.get("Authorization");
  const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) return jsonResponse({ error: "Sign in as an administrator." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const redirectTo = Deno.env.get("AGENT_INVITE_REDIRECT_URL");
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !redirectTo) {
    return jsonResponse({ error: "Agent invitation service is not configured." }, 500);
  }
  let inviteRedirect: URL;
  try {
    inviteRedirect = new URL(redirectTo);
  } catch {
    return jsonResponse({ error: "Agent invitation redirect URL is invalid." }, 500);
  }
  if (!inviteRedirect.pathname.endsWith("/agent-invite.html")) {
    return jsonResponse({ error: "Agent invitation redirect must point to agent-invite.html." }, 500);
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: authData, error: authError } = await authClient.auth.getUser(accessToken);
  if (authError || authData.user?.app_metadata?.role !== "admin") {
    return jsonResponse({ error: "Administrator access required." }, 403);
  }

  let email: string;
  try {
    const body = await request.json();
    email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  } catch {
    return jsonResponse({ error: "Provide a valid email address." }, 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse({ error: "Provide a valid email address." }, 400);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: inviteData, error: inviteError } =
    await adminClient.auth.admin.inviteUserByEmail(email, { redirectTo });
  if (inviteError || !inviteData.user) {
    return jsonResponse({
      error: inviteError?.message || "The invitation could not be created.",
    }, 400);
  }

  const { error: roleError } = await adminClient.auth.admin.updateUserById(
    inviteData.user.id,
    {
      app_metadata: {
        ...inviteData.user.app_metadata,
        role: "agent",
      },
    },
  );
  if (roleError) {
    return jsonResponse({
      error: "Invitation was sent, but Agent access could not be assigned. Use Manage user roles to finish setup.",
    }, 500);
  }

  const { error: accountError } = await adminClient
    .from("agent_accounts")
    .upsert({
      user_id: inviteData.user.id,
      email,
      role: "agent",
      is_active: true,
      updated_at: new Date().toISOString(),
    });
  if (accountError) {
    return jsonResponse({
      error: "Invitation was sent, but the Agent account could not be provisioned. Retry after checking agent_accounts permissions.",
    }, 500);
  }

  return jsonResponse({ message: `Agent invitation sent to ${email}.` });
});
