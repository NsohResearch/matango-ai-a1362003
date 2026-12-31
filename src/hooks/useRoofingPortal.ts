import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { callEdgeFunction } from "@/lib/edge-functions";
import { useAuth } from "@/hooks/useAuth";
import { buildRoofingPack, toE164, type RoofingBusiness } from "@/lib/knowledgePacks/roofingBusiness";
import type { Json, Tables } from "@/integrations/supabase/types";
import { ROOFING_TOOLS } from "../../supabase/functions/_shared/kahPrompt";
import type { ReadinessItem } from "../../supabase/functions/_shared/kahReadiness";

export type Deployment = Tables<"operator_deployments">;
export type KnowledgeDoc = Tables<"operator_knowledge_docs">;

export interface PortalStatus {
  ready: boolean;
  canPay: boolean;
  items: ReadinessItem[];
  status: string;
  subscription: { tier: string; status: string; setup_fee_paid_at: string | null; current_period_end: string | null; cancel_at_period_end: boolean } | null;
}

export interface DeploymentConfig {
  handoff?: Record<string, string>;
  compliance?: Record<string, unknown>;
  business?: { ownerName: string; phone: string; email: string; address: string; license: string };
  pack_confirmed_at?: string | null;
  [key: string]: unknown;
}

export const configOf = (d: Deployment | null | undefined) => (d?.config ?? {}) as DeploymentConfig;

/** The details form's values, rebuilt from a saved workspace. */
export function businessOf(d: Deployment): RoofingBusiness | null {
  const c = configOf(d);
  if (!c.business) return null;
  const h = d.business_hours as { timezone: string; weekdays: { start: string; end: string }; saturday: unknown };
  return {
    companyName: d.display_name, ...c.business,
    emergencyPhone: c.handoff?.emergency_transfer_number ?? "",
    zips: d.service_area_zips ?? [], timezone: h.timezone,
    weekdayStart: h.weekdays.start, weekdayEnd: h.weekdays.end, saturday: !!h.saturday,
  };
}

const packKey = (d: Pick<KnowledgeDoc, "metadata">) => (d.metadata as { pack_key?: string } | null)?.pack_key;

export function useRoofingPortal() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const uid = user?.id;

  const deployment = useQuery({
    queryKey: ["roofing-portal", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.from("operator_deployments").select("*")
        .eq("user_id", uid!).eq("operator_slug", "kah").eq("industry_slug", "roofers")
        .order("created_at").limit(1).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const id = deployment.data?.id;

  const docs = useQuery({
    queryKey: ["roofing-portal-docs", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from("operator_knowledge_docs").select("*")
        .eq("deployment_id", id!).order("priority", { ascending: false }).order("title");
      if (error) throw error;
      return data;
    },
  });

  const status = useQuery({
    queryKey: ["roofing-portal-status", id],
    enabled: !!id,
    queryFn: () => callEdgeFunction("kah-portal", { action: "status", deployment_id: id }) as Promise<PortalStatus>,
  });

  const refresh = () => Promise.all([
    qc.invalidateQueries({ queryKey: ["roofing-portal", uid] }),
    qc.invalidateQueries({ queryKey: ["roofing-portal-docs"] }),
    qc.invalidateQueries({ queryKey: ["roofing-portal-status"] }),
  ]);

  const saveBusiness = useMutation({
    mutationFn: async (b: RoofingBusiness) => {
      const orgId = await saveCompany(uid!, b);
      const current = deployment.data;
      const config = configOf(current);
      const emergency = toE164(b.emergencyPhone);
      const row = {
        display_name: b.companyName,
        service_area_zips: b.zips,
        language_secondary: "es",
        business_hours: {
          timezone: b.timezone,
          weekdays: { start: b.weekdayStart, end: b.weekdayEnd },
          saturday: b.saturday ? { start: "08:00", end: "16:00" } : null,
          sunday: null,
        },
        config: {
          ...config,
          handoff: { ...config.handoff, emergency_transfer_number: emergency, lead_email: config.handoff?.lead_email || b.email },
          business: { ownerName: b.ownerName, phone: b.phone, email: b.email, address: b.address, license: b.license },
        } as unknown as Json,
      };
      const { data: saved, error } = current
        ? await supabase.from("operator_deployments").update(row).eq("id", current.id).select("*").single()
        : await supabase.from("operator_deployments").insert({ ...row, org_id: orgId, user_id: uid!, operator_slug: "kah", industry_slug: "roofers" }).select("*").single();
      if (error) throw error;

      const { error: toolError } = await supabase.from("operator_tools").upsert(
        ROOFING_TOOLS.map((tool_name) => ({ deployment_id: saved.id, tool_name, provider: tool_name.includes("inspection") || tool_name === "check_availability" ? "google_calendar" : "matango", is_enabled: true })),
        { onConflict: "deployment_id,tool_name", ignoreDuplicates: true },
      );
      if (toolError) throw toolError;

      // Keep already loaded answers in step with the new details.
      const own = buildRoofingPack({ ...b, emergencyPhone: emergency }).filter((d) => d.fromBusiness);
      for (const d of own) {
        const existing = docs.data?.find((x) => packKey(x) === d.packKey);
        if (!existing) continue;
        const { error: docError } = await supabase.from("operator_knowledge_docs").update({ content: d.content }).eq("id", existing.id);
        if (docError) throw docError;
      }

      const { error: profileError } = await supabase.from("profiles")
        .update({ account_type: "company", onboarding_completed: true }).eq("user_id", uid!);
      if (profileError) throw profileError;
      await qc.invalidateQueries({ queryKey: ["profile", uid] });
    },
    onSuccess: refresh,
  });

  const loadPack = useMutation({
    mutationFn: async () => {
      const business = deployment.data && businessOf(deployment.data);
      if (!business) throw new Error("Save your business details first.");
      const have = new Set((docs.data ?? []).map(packKey));
      const rows = buildRoofingPack(business).filter((d) => !have.has(d.packKey)).map((d) => ({
        deployment_id: id!, user_id: uid!, category: d.category, doc_type: d.doc_type, title: d.title,
        content: d.content ?? null, question: d.question ?? null, answer: d.answer ?? null,
        tags: d.tags ?? [], status: "active", priority: d.priority ?? 0,
        metadata: { pack: "roofers", pack_key: d.packKey },
      }));
      if (!rows.length) return;
      const { error } = await supabase.from("operator_knowledge_docs").insert(rows);
      if (error) throw error;
    },
    onSuccess: refresh,
  });

  const setConfirmed = async (confirmed: boolean) => {
    const { error } = await supabase.from("operator_deployments").update({
      config: { ...configOf(deployment.data), pack_confirmed_at: confirmed ? new Date().toISOString() : null } as unknown as Json,
    }).eq("id", id!);
    if (error) throw error;
  };

  const saveDoc = useMutation({
    mutationFn: async ({ doc, text }: { doc: KnowledgeDoc; text: string }) => {
      const { error } = await supabase.from("operator_knowledge_docs")
        .update(doc.doc_type === "faq" ? { answer: text } : { content: text }).eq("id", doc.id);
      if (error) throw error;
      if (configOf(deployment.data).pack_confirmed_at) await setConfirmed(false);
    },
    onSuccess: refresh,
  });

  const removeDoc = useMutation({
    mutationFn: async (doc: KnowledgeDoc) => {
      const { error } = await supabase.from("operator_knowledge_docs").delete().eq("id", doc.id);
      if (error) throw error;
    },
    onSuccess: refresh,
  });

  const confirmPack = useMutation({ mutationFn: () => setConfirmed(true), onSuccess: refresh });

  const setLive = useMutation({
    mutationFn: (live: boolean) => callEdgeFunction("kah-portal", { action: live ? "go_live" : "pause", deployment_id: id }),
    onSuccess: refresh,
  });

  return { deployment, docs, status, saveBusiness, loadPack, saveDoc, removeDoc, confirmPack, setLive, refresh };
}

async function saveCompany(uid: string, b: RoofingBusiness): Promise<string> {
  const fields = { name: b.companyName, company_email: b.email, company_phone: b.phone, address_line1: b.address, industry: "Roofing" };
  const { data: existing, error } = await supabase.from("organizations").select("id").eq("owner_id", uid).order("created_at").limit(1).maybeSingle();
  if (error) throw error;
  if (existing) {
    const { error: updateError } = await supabase.from("organizations").update(fields).eq("id", existing.id);
    if (updateError) throw updateError;
    return existing.id;
  }
  const slug = `${b.companyName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "roofing"}-${crypto.randomUUID().slice(0, 6)}`;
  const { data: org, error: insertError } = await supabase.from("organizations").insert({ ...fields, owner_id: uid, slug }).select("id").single();
  if (insertError) throw insertError;
  const { error: memberError } = await supabase.from("memberships").insert({ organization_id: org.id, user_id: uid, role: "owner" });
  if (memberError) throw memberError;
  return org.id;
}
