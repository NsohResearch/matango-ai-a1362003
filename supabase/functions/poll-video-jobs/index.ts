// Scheduled check that keeps videos moving when nobody has the page open.
import { createClient } from "npm:@supabase/supabase-js@2";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { advanceVideos } from "../_shared/videoEngine.ts";

Deno.serve(async (req) => {
  const refused = authenticateCronRequest(req);
  if (refused) return refused;
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    return Response.json({ open: await advanceVideos(admin) });
  } catch (e) {
    console.error("poll-video-jobs", e);
    return Response.json({ error: "The check failed" }, { status: 500 });
  }
});
