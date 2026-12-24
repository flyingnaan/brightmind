import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

// Deletes the signed-in person's rounds, levels and account. Nobody else's data can be named:
// the person is taken from their own sign-in token, never from the request body.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Not signed in" }, 401);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return json({ error: "Not signed in" }, 401);
  const uid = data.user.id;

  for (const table of ["rounds", "player_levels"]) {
    const { error: e } = await admin.from(table).delete().eq("user_id", uid);
    if (e) return json({ error: "Could not delete the records" }, 500);
  }
  const { error: gone } = await admin.auth.admin.deleteUser(uid);
  if (gone) return json({ error: "Could not delete the account" }, 500);
  return json({ deleted: true });
});
