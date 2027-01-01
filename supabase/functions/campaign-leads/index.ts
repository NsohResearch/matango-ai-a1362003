// Campaign sign-up forms. `form` and `submit` are open to visitors and only work
// for a form its owner has switched on; everything else needs a signed-in owner.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.25.76";
import { json, signedInUser } from "../_shared/caller.ts";
import { type LeadForm, qualificationGaps } from "../_shared/leadPlan.ts";

const uuid = z.string().uuid();
const slug = z.string().regex(/^[a-z0-9-]{3,90}$/);
const webUrl = z.string().trim().url().max(500).refine((u) => /^https?:\/\//i.test(u), "Use a web address.");
const Form = z.object({
  business_name: z.string().trim().min(1).max(120),
  headline: z.string().trim().min(1).max(160),
  intro: z.string().trim().max(600),
  button: z.string().trim().min(1).max(40),
  privacy_url: webUrl,
  rules: z.object({ mode: z.enum(["rules", "manual", "everyone"]), work_email: z.boolean(), company: z.boolean(), near_term: z.boolean() }),
});
const optional = (max: number) => z.string().trim().max(max).default("");
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("form"), slug }),
  z.object({
    action: z.literal("submit"), slug,
    first_name: z.string().trim().min(1).max(80), last_name: z.string().trim().min(1).max(80),
    email: z.string().trim().toLowerCase().email().max(255),
    phone: optional(40), company: optional(160), job_title: optional(120), message: optional(2000),
    timeline: z.enum(["now", "quarter", "later", "exploring"]),
    consent: z.literal(true),
    website: optional(200), // hidden from people; only automated senders fill it in
    utm: z.object({ source: optional(200), medium: optional(200), campaign: optional(200), content: optional(200) }).default({}),
  }),
  z.object({ action: z.literal("save-form"), campaign_id: uuid, form: Form, is_published: z.boolean() }),
  z.object({ action: z.literal("qualify"), lead_id: uuid }),
]);

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function publishedForm(name: string) {
  const { data, error } = await admin.from("landing_pages").select("id,user_id,campaign_id,content").eq("slug", name).eq("is_published", true).maybeSingle();
  if (error) throw error;
  if (!data?.campaign_id) return null;
  const owner = await admin.from("profiles").select("account_status").eq("user_id", data.user_id).maybeSingle();
  if (owner.error) throw owner.error;
  return owner.data?.account_status === "active" ? { ...data, content: data.content as unknown as LeadForm } : null;
}

const audit = async (user: string, action: string, id: string) => {
  const { error } = await admin.from("content_audit_logs").insert({ user_id: user, tenant_id: user, action, resource_id: id });
  if (error) throw error;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: "Please check the form and try again.", fields: parsed.error.flatten().fieldErrors }, 400);
    const b = parsed.data;

    if (b.action === "form" || b.action === "submit") {
      const page = await publishedForm(b.slug);
      if (!page) return json({ error: "This form is not available." }, 404);
      const { business_name, headline, intro, button, privacy_url, rules } = page.content;
      if (b.action === "form") return json({ business_name, headline, intro, button, privacy_url });
      if (b.website) return json({ ok: true });

      const existing = await admin.from("leads").select("id,qualified_at").eq("landing_page_id", page.id).eq("email", b.email).maybeSingle();
      if (existing.error) throw existing.error;
      // A qualified lead is never changed by a later anonymous submission.
      if (existing.data?.qualified_at) return json({ ok: true });

      const gaps = qualificationGaps(b, rules);
      const details = {
        name: `${b.first_name} ${b.last_name}`, phone: b.phone || null, company: b.company || null, role: b.job_title || null,
        form_answers: { first_name: b.first_name, last_name: b.last_name, timeline: b.timeline, message: b.message },
        utm_source: b.utm.source || null, utm_medium: b.utm.medium || null, utm_campaign: b.utm.campaign || null, utm_content: b.utm.content || null,
        consented_at: new Date().toISOString(), qualification_gaps: gaps,
        ...(gaps.length ? {} : { qualified_at: new Date().toISOString(), stage: "qualified" }),
      };
      if (existing.data) {
        const { error } = await admin.from("leads").update(details).eq("id", existing.data.id).is("qualified_at", null);
        if (error) throw error;
      } else {
        const campaign = await admin.from("unified_campaigns").select("org_id,brand_id").eq("id", page.campaign_id).eq("user_id", page.user_id).single();
        if (campaign.error) throw campaign.error;
        const { error } = await admin.from("leads").insert({
          ...details, ...campaign.data, user_id: page.user_id, campaign_id: page.campaign_id, landing_page_id: page.id, email: b.email, source: "campaign_form",
        });
        // The same person pressing twice is one lead, not an error.
        if (error && error.code !== "23505") throw error;
      }
      return json({ ok: true });
    }

    const user = await signedInUser(req, admin);
    if (!user) return json({ error: "Please sign in." }, 401);
    const profile = await admin.from("profiles").select("account_status").eq("user_id", user).maybeSingle();
    if (profile.data?.account_status !== "active") return json({ error: "Your account cannot manage campaign leads." }, 403);

    if (b.action === "qualify") {
      const { data, error } = await admin.from("leads")
        .update({ qualified_at: new Date().toISOString(), qualification_gaps: [], stage: "qualified" })
        .eq("id", b.lead_id).eq("user_id", user).not("campaign_id", "is", null).is("qualified_at", null).select("id").maybeSingle();
      if (error) throw error;
      if (!data) return json({ error: "This lead is already qualified or is not yours." }, 404);
      await audit(user, "lead_qualified", data.id);
      return json({ ok: true });
    }

    const campaign = await admin.from("unified_campaigns").select("id,name").eq("id", b.campaign_id).eq("user_id", user).maybeSingle();
    if (campaign.error) throw campaign.error;
    if (!campaign.data) return json({ error: "Campaign not found." }, 404);
    const values = { headline: b.form.headline, content: b.form, is_published: b.is_published };
    const existing = await admin.from("landing_pages").select("id,slug,user_id").eq("campaign_id", b.campaign_id).maybeSingle();
    if (existing.error) throw existing.error;
    if (existing.data && existing.data.user_id !== user) return json({ error: "Campaign not found." }, 404);
    const stem = campaign.data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "campaign";
    const newSlug = existing.data?.slug ?? `${stem}-${crypto.randomUUID().slice(0, 8)}`;
    const saved = existing.data
      ? await admin.from("landing_pages").update({ ...values, slug: newSlug }).eq("id", existing.data.id).select("id,slug").single()
      : await admin.from("landing_pages").insert({ ...values, slug: newSlug, user_id: user, campaign_id: b.campaign_id }).select("id,slug").single();
    if (saved.error) throw saved.error;
    await audit(user, b.is_published ? "lead_form_published" : "lead_form_saved", saved.data.id);
    return json({ slug: saved.data.slug });
  } catch (error) {
    console.error("campaign-leads failed", error instanceof Error ? error.message : JSON.stringify(error));
    return json({ error: "That could not be saved. Please try again." }, 500);
  }
});
