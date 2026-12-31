// Provisions / updates a Retell agent for a Ka'h deployment and returns an
// access token for a browser web-call test. Bilingual (English + Spanish),
// system prompt assembled from Brand Brain + knowledge + guardrails, and the
// full Ka'h tool registry wired as Retell custom functions pointing back at
// operator-retell-webhook.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { buildKahPrompt, isBilingual, kahGreeting, TOOL_SCHEMAS } from "../_shared/kahPrompt.ts";

const RETELL = "https://api.retellai.com";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization") ?? "";
    if (!auth.startsWith("Bearer ")) return json({ error: "auth required" }, 401);

    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: auth } },
    });
    const { data: claims } = await sb.auth.getClaims(auth.replace("Bearer ", ""));
    if (!claims?.claims?.sub) return json({ error: "auth required" }, 401);

    const body = await req.json().catch(() => ({}));
    const { deployment_id, action = "sync_agent" } = body as { deployment_id: string; action?: "sync_agent" | "web_call" };
    if (!deployment_id) return json({ error: "deployment_id required" }, 400);

    const service = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: deployment } = await service.from("operator_deployments").select("*").eq("id", deployment_id).maybeSingle();
    if (!deployment) return json({ error: "deployment not found" }, 404);
    if (deployment.user_id !== claims.claims.sub) return json({ error: "forbidden" }, 403);

    const { data: docs } = await service.from("operator_knowledge_docs").select("category,doc_type,title,content,question,answer,status").eq("deployment_id", deployment_id);
    const { data: tools } = await service.from("operator_tools").select("tool_name,is_enabled").eq("deployment_id", deployment_id);

    const bilingual = isBilingual(deployment);
    const timezone = deployment.business_hours?.timezone ?? "America/New_York";
    const systemPrompt = `${buildKahPrompt(deployment, docs ?? [])}\n\nCURRENT TIME: {{current_time_${timezone}}}`;

    const retellKey = Deno.env.get("RETELL_API_KEY");
    if (!retellKey) return json({ stub: true, system_prompt: systemPrompt, message: "Add RETELL_API_KEY to provision the live agent." });

    const webhookUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/operator-retell-webhook`;
    const enabledTools = (tools ?? []).filter((t: any) => t.is_enabled).map((t: any) => t.tool_name);
    const customFunctions = enabledTools
      .filter(n => TOOL_SCHEMAS[n] && n !== "live_transfer")
      .map(n => ({
        type: "custom",
        name: n,
        description: TOOL_SCHEMAS[n].description,
        url: webhookUrl,
        speak_during_execution: true,
        speak_after_execution: true,
        execution_message_description: "Working on it…",
        parameters: TOOL_SCHEMAS[n].parameters,
      }));

    // The phone service itself moves the call, so a transfer is a real transfer.
    const transferTo = deployment.config?.handoff?.emergency_transfer_number;
    const generalTools = [...customFunctions, ...(transferTo && enabledTools.includes("live_transfer") ? [{
      type: "transfer_call", name: "live_transfer", description: TOOL_SCHEMAS.live_transfer.description,
      transfer_destination: { type: "predefined", number: transferTo }, transfer_option: { type: "cold_transfer" },
    }] : [])];

    // 1. Ensure LLM
    let llmId: string | null = deployment.config?.retell_llm_id ?? null;
    const llmPayload = {
      model: "gpt-4o",
      general_prompt: systemPrompt,
      general_tools: generalTools,
      begin_message: kahGreeting(deployment),
    };
    if (llmId) {
      const r = await retellCall(`/update-retell-llm/${llmId}`, "PATCH", retellKey, llmPayload);
      if (!r.ok) return json({ error: `retell llm update: ${r.error}` }, 502);
    } else {
      const r = await retellCall(`/create-retell-llm`, "POST", retellKey, llmPayload);
      if (!r.ok) return json({ error: `retell llm create: ${r.error}` }, 502);
      llmId = r.data.llm_id;
    }

    // 2. Ensure Agent
    let agentId: string | null = deployment.config?.retell_agent_id ?? null;
    const agentPayload: any = {
      response_engine: { type: "retell-llm", llm_id: llmId },
      agent_name: `Ka'h — ${deployment.display_name}`,
      voice_id: deployment.voice_id || "11labs-Adrian",
      language: bilingual ? "multi" : (deployment.language_primary === "es" ? "es-US" : "en-US"),
      enable_backchannel: true,
      interruption_sensitivity: 0.8,
      responsiveness: 0.9,
      webhook_url: webhookUrl,
    };
    if (agentId) {
      const r = await retellCall(`/update-agent/${agentId}`, "PATCH", retellKey, agentPayload);
      if (!r.ok) return json({ error: `retell agent update: ${r.error}` }, 502);
    } else {
      const r = await retellCall(`/create-agent`, "POST", retellKey, agentPayload);
      if (!r.ok) return json({ error: `retell agent create: ${r.error}` }, 502);
      agentId = r.data.agent_id;
    }

    // Persist IDs
    await service.from("operator_deployments").update({
      config: { ...(deployment.config ?? {}), retell_llm_id: llmId, retell_agent_id: agentId, bilingual },
    }).eq("id", deployment_id);

    if (action === "web_call") {
      const r = await retellCall(`/v2/create-web-call`, "POST", retellKey, { agent_id: agentId });
      if (!r.ok) return json({ error: `retell web call: ${r.error}` }, 502);
      return json({ ok: true, agent_id: agentId, llm_id: llmId, access_token: r.data.access_token, call_id: r.data.call_id, system_prompt: systemPrompt });
    }

    return json({ ok: true, agent_id: agentId, llm_id: llmId, tools_synced: generalTools.length, system_prompt: systemPrompt });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});

async function retellCall(path: string, method: string, key: string, body: unknown) {
  const res = await fetch(`${RETELL}${path}`, {
    method, headers: { "Authorization": `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) return { ok: false, error: `${res.status} ${text}` } as const;
  try { return { ok: true, data: JSON.parse(text) } as const; } catch { return { ok: true, data: {} } as const; }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
