// Who is asking: a signed-in person working on their own posts, or the schedule.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { authenticateCronRequest } from "./cron-auth.ts";

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

export async function signedInUser(req: Request, admin: SupabaseClient): Promise<string | null> {
  const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
  if (!token) return null;
  return (await admin.auth.getUser(token)).data.user?.id ?? null;
}

/** Returns the person's id, undefined for the schedule, or a refusal. */
export async function personOrSchedule(req: Request, admin: SupabaseClient): Promise<string | undefined | Response> {
  if (!authenticateCronRequest(req)) return undefined;
  return await signedInUser(req, admin) ?? json({ error: "Please sign in." }, 401);
}
