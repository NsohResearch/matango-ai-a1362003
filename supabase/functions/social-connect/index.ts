// Connects a person's own Facebook Pages and Instagram accounts.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.25.76";
import { json, signedInUser } from "../_shared/caller.ts";
import { ChannelError, graph, META_SCOPES } from "../_shared/channels.ts";
import { encrypt, readState, signState } from "../_shared/secretBox.ts";

const ORIGINS = [
  "https://matango.ai", "https://www.matango.ai", "https://matango-ai.lovable.app",
  "https://id-preview--20a37c30-ab89-4bf5-95c9-8a92e8412fae.lovable.app",
];
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("status") }),
  z.object({ action: z.literal("start"), origin: z.string() }),
  z.object({ action: z.literal("finish"), code: z.string().min(1).max(2000), state: z.string().min(1).max(2000) }),
  z.object({ action: z.literal("disconnect"), connection_id: z.string().uuid() }),
]);

const redirectUri = (origin: string) => `${origin}/social-callback`;

async function finish(admin: SupabaseClient, user: string, code: string, origin: string, app: { id: string; secret: string }) {
  const short = await graph("oauth/access_token", "", { client_id: app.id, client_secret: app.secret, redirect_uri: redirectUri(origin), code });
  const long = await graph("oauth/access_token", "", { grant_type: "fb_exchange_token", client_id: app.id, client_secret: app.secret, fb_exchange_token: short.access_token });
  // Keys for Pages made from a long-lived sign-in do not expire on their own.
  const pages = await graph("me/accounts", long.access_token, { fields: "id,name,access_token,instagram_business_account{id,username}", limit: "100" });
  // deno-lint-ignore no-explicit-any
  const channels = (pages.data ?? []).filter((p: any) => p.access_token).flatMap((p: any) => [
    { platform: "facebook", id: p.id, name: p.name, token: p.access_token },
    ...(p.instagram_business_account ? [{ platform: "instagram", id: p.instagram_business_account.id, name: p.instagram_business_account.username, token: p.access_token }] : []),
  ]);
  for (const c of channels) {
    const { data, error } = await admin.from("social_connections").upsert({
      user_id: user, platform: c.platform, platform_user_id: c.id, platform_username: c.name, is_valid: true, last_error: null,
      scopes: META_SCOPES, last_verified_at: new Date().toISOString(),
    }, { onConflict: "user_id,platform,platform_user_id" }).select("id").single();
    if (error) throw new Error(error.message);
    const saved = await admin.from("social_connection_tokens").upsert({ connection_id: data.id, token_ciphertext: await encrypt(c.token), updated_at: new Date().toISOString() });
    if (saved.error) throw new Error(saved.error.message);
  }
  return channels.map((c: { platform: string; name: string }) => ({ platform: c.platform, name: c.name }));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const user = await signedInUser(req, admin);
    if (!user) return json({ error: "Please sign in." }, 401);
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: "Invalid request", fields: parsed.error.flatten().fieldErrors }, 400);
    const b = parsed.data;
    const app = { id: Deno.env.get("META_APP_ID") ?? "", secret: Deno.env.get("META_APP_SECRET") ?? "" };
    const ready = !!app.id && !!app.secret;
    if (b.action === "status") return json({ meta: ready });

    const { data: readOnly } = await admin.rpc("has_role", { _user_id: user, _role: "read_only" });
    if (readOnly) return json({ error: "You have read-only access. Ask your administrator to change channels." }, 403);

    if (b.action === "disconnect") {
      const { data: mine } = await admin.from("social_connections").select("id").eq("id", b.connection_id).eq("user_id", user).maybeSingle();
      if (!mine) return json({ error: "That channel was not found." }, 404);
      const stopped = await admin.from("social_posts").update({ status: "cancelled", error_message: "Cancelled because the channel was disconnected." }).eq("connection_id", mine.id).eq("status", "scheduled");
      if (stopped.error) throw new Error(stopped.error.message);
      const { error } = await admin.from("social_connections").delete().eq("id", mine.id);
      if (error) throw new Error(error.message);
      return json({ ok: true });
    }

    if (!ready) return json({ error: "Facebook and Instagram sign-in is not switched on yet." }, 503);
    if (b.action === "start") {
      if (!ORIGINS.includes(b.origin)) return json({ error: "Open Matango at matango.ai to connect a channel." }, 400);
      const url = new URL("https://www.facebook.com/v26.0/dialog/oauth");
      url.search = new URLSearchParams({
        client_id: app.id, redirect_uri: redirectUri(b.origin), response_type: "code", scope: META_SCOPES.join(","),
        state: await signState({ user, origin: b.origin, expires: Date.now() + 15 * 60_000 }),
      }).toString();
      return json({ url: url.toString() });
    }
    const state = await readState(b.state);
    if (!state || state.user !== user) return json({ error: "This sign-in expired or was started by someone else. Please connect again." }, 400);
    const channels = await finish(admin, user, b.code, state.origin, app);
    if (!channels.length) return json({ error: "No Facebook Page was shared. Connect again and select at least one Page." }, 400);
    return json({ channels });
  } catch (e) {
    console.error("social-connect", e instanceof Error ? e.message : e);
    return json({ error: e instanceof ChannelError ? e.message : "The channel could not be connected. Please try again." }, 500);
  }
});
