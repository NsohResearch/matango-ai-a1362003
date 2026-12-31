// Receives Retell custom-function calls and call events, dispatches to
// operator-tool-call, and stores transcripts/recordings via operator_call_logs.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { Retell } from "npm:retell-sdk@4";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const key = Deno.env.get("RETELL_API_KEY");
    if (!key) return json({ error: "Phone service is not connected" }, 503);
    const raw = await req.text();
    const signature = req.headers.get("x-retell-signature") ?? "";
    if (!signature || !(await Retell.verify(raw, key, signature))) return json({ error: "Invalid signature" }, 401);
    const payload = JSON.parse(raw);
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    // Retell sends two shapes: function calls (name + args + call.agent_id) and call events (event + call).
    if (payload?.name && payload?.args) {
      const agentId = payload.call?.agent_id;
      const { data: deployment } = await sb.from("operator_deployments")
        .select("id").eq("config->>retell_agent_id", agentId).maybeSingle();
      if (!deployment) return json({ error: "deployment not found for agent" }, 404);

      const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/operator-tool-call`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}` },
        body: JSON.stringify({
          deployment_id: deployment.id, tool_name: payload.name,
          arguments: payload.args, call_sid: payload.call?.call_id,
        }),
      });
      const data = await res.json();
      return json(data);
    }

    if (payload?.event && payload?.call) {
      const agentId = payload.call.agent_id;
      const { data: deployment } = await sb.from("operator_deployments")
        .select("id, user_id").eq("config->>retell_agent_id", agentId).maybeSingle();
      if (deployment && (payload.event === "call_ended" || payload.event === "call_analyzed")) {
        const call = payload.call;
        const analysis = call.call_analysis ?? {};
        const row = {
          deployment_id: deployment.id,
          user_id: deployment.user_id,
          call_sid: call.call_id,
          caller_number: call.from_number ?? null,
          direction: call.direction ?? "inbound",
          duration_seconds: call.duration_ms ? Math.round(call.duration_ms / 1000) : null,
          ...(call.start_timestamp ? { started_at: new Date(call.start_timestamp).toISOString() } : {}),
          ended_at: call.end_timestamp ? new Date(call.end_timestamp).toISOString() : null,
          transcript: call.transcript ?? null,
          recording_url: call.recording_url ?? null,
          summary: analysis.call_summary ?? null,
          metadata: analysis,
        };
        // The analysis arrives after the call ends: update that call instead of logging it twice.
        const { data: existing } = await sb.from("operator_call_logs").select("id")
          .eq("deployment_id", deployment.id).eq("call_sid", call.call_id).limit(1).maybeSingle();
        const { error } = existing
          ? await sb.from("operator_call_logs").update(row).eq("id", existing.id)
          : await sb.from("operator_call_logs").insert(row);
        if (error) throw error;
      }
      return json({ ok: true });
    }

    return json({ ok: true, ignored: true });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
