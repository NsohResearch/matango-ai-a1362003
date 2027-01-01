// Publishes posts that are due. Runs on a schedule for everyone, and right away
// for one person who chose "Publish now" or "Try again".
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { json, personOrSchedule } from "../_shared/caller.ts";
import { ChannelError, type ChannelPlatform, publish, UnconfirmedError } from "../_shared/channels.ts";
import { decrypt } from "../_shared/secretBox.ts";

const UNCONFIRMED = "We could not confirm whether this was published. Check the channel before trying again.";
const MAX_PASSES = 15;

// deno-lint-ignore no-explicit-any
async function publishOne(admin: SupabaseClient, post: any) {
  const save = async (values: Record<string, unknown>) => {
    const { error } = await admin.from("social_posts").update(values).eq("id", post.id).eq("status", "publishing");
    if (error) throw new Error(error.message);
  };
  const fail = async (message: string) => {
    await save({ status: "failed", error_message: message });
    await admin.from("notifications").insert({ user_id: post.user_id, type: "error", title: `A ${post.platform} post was not published`, message });
  };
  try {
    const [{ data: parent }, { data: channel }] = await Promise.all([
      admin.from("scheduled_posts").select("hashtags, image_url, workflow_id, asset_library(type, review_status, url)").eq("id", post.scheduled_post_id).single(),
      admin.from("social_connections").select("id, platform, platform_user_id, is_valid, social_connection_tokens(token_ciphertext)").eq("id", post.connection_id).eq("user_id", post.user_id).maybeSingle(),
    ]);
    // deno-lint-ignore no-explicit-any
    const sealed = (channel as any)?.social_connection_tokens?.token_ciphertext as string | undefined;
    if (!channel?.is_valid || !sealed) return await fail("This channel is no longer connected. Reconnect it, then try again.");
    // deno-lint-ignore no-explicit-any
    const asset = parent?.asset_library as any;
    if (parent?.image_url && (asset?.review_status !== "approved" || asset.url !== parent.image_url)) return await fail("This content is no longer approved.");

    const kind = asset?.type === "video" ? "video" as const : "image" as const;
    const tags = (parent?.hashtags ?? []).map((t: string) => t.startsWith("#") ? t : `#${t}`).join(" ");
    const outcome = await publish({
      platform: channel.platform as ChannelPlatform, accountId: channel.platform_user_id!, token: await decrypt(sealed), ref: post.provider_ref,
      caption: [post.content, tags].filter(Boolean).join("\n\n"),
      media: parent?.image_url ? { kind, url: admin.storage.from(kind === "video" ? "videos" : "content").getPublicUrl(parent.image_url).data.publicUrl } : null,
    });
    if (outcome.state === "processing") {
      if (post.retry_count >= MAX_PASSES) return await fail("Instagram took too long to prepare this file. Try again.");
      return await save({ status: "processing", provider_ref: outcome.ref });
    }
    await save({ status: "published", platform_post_id: outcome.id, permalink: outcome.permalink, published_at: new Date().toISOString(), error_message: null });
    await admin.from("aao_activity_log").insert({
      user_id: post.user_id, aao_type: "distribution", action: "post.published", description: `Published to ${post.platform}`, status: "completed",
      completed_at: new Date().toISOString(), metadata: { social_post_id: post.id, workflow_id: parent?.workflow_id },
    });
  } catch (e) {
    console.error("publishing failed", post.id, e instanceof Error ? `${e.name}: ${e.message}` : e);
    if (e instanceof ChannelError && e.reconnect) {
      await admin.from("social_connections").update({ is_valid: false, last_error: e.message }).eq("id", post.connection_id);
      return await fail(`${e.message} Reconnect this channel, then try again.`);
    }
    await fail(e instanceof ChannelError ? e.message : e instanceof UnconfirmedError ? UNCONFIRMED : "This could not be published. Try again.");
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const user = await personOrSchedule(req, admin);
    if (user instanceof Response) return user;
    const { data: due, error } = await admin.rpc("claim_due_posts", { p_user: user ?? null, p_max: 20 });
    if (error) throw new Error(error.message);
    await Promise.allSettled(due.map((post: unknown) => publishOne(admin, post)));
    return json({ processed: due.length });
  } catch (e) {
    console.error("publish-posts", e);
    return json({ error: "Publishing could not start. Please try again." }, 500);
  }
});
