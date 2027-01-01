// Brings each post's results back from its channel: hourly for everyone, or now
// for one person who asks.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { json, personOrSchedule } from "../_shared/caller.ts";
import { ChannelError, type ChannelPlatform, readResults } from "../_shared/channels.ts";
import { decrypt } from "../_shared/secretBox.ts";

// deno-lint-ignore no-explicit-any
async function collect(admin: SupabaseClient, post: any): Promise<boolean> {
  const sealed = post.social_connections?.social_connection_tokens?.token_ciphertext;
  if (!sealed) return false;
  try {
    const results = await readResults(post.platform as ChannelPlatform, post.platform_post_id, await decrypt(sealed));
    const { error } = await admin.rpc("record_post_results", { p_post: post.id, p_metrics: results });
    if (error) throw new Error(error.message);
    return true;
  } catch (e) {
    console.error("results failed", post.id, e instanceof Error ? e.message : e);
    // Recorded so one broken post does not hold back the others.
    await admin.rpc("record_post_results", { p_post: post.id, p_metrics: {} });
    if (e instanceof ChannelError && e.reconnect && /token|session/i.test(e.message)) {
      await admin.from("social_connections").update({ is_valid: false, last_error: e.message }).eq("id", post.connection_id);
    }
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const user = await personOrSchedule(req, admin);
    if (user instanceof Response) return user;
    let query = admin.from("social_posts")
      .select("id, platform, platform_post_id, connection_id, social_connections!inner(is_valid, social_connection_tokens(token_ciphertext))")
      .eq("status", "published").not("platform_post_id", "is", null).eq("social_connections.is_valid", true)
      .gte("published_at", new Date(Date.now() - 30 * 86_400_000).toISOString())
      .order("metrics->last_collected", { ascending: true, nullsFirst: true }).limit(100);
    if (user) query = query.eq("user_id", user);
    const { data: posts, error } = await query;
    if (error) throw new Error(error.message);
    let collected = 0;
    for (let i = 0; i < posts.length; i += 10) {
      collected += (await Promise.all(posts.slice(i, i + 10).map((p) => collect(admin, p)))).filter(Boolean).length;
    }
    return json({ collected, total: posts.length });
  } catch (e) {
    console.error("collect-metrics", e);
    return json({ error: "Results could not be refreshed. Please try again." }, 500);
  }
});
