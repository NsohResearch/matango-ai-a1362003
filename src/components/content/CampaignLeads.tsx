import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { callEdgeFunction } from "@/lib/edge-functions";
import { DEFAULT_RULES, TIMELINES, type LeadForm, type LeadMode, type LeadRules, type Timeline } from "../../../supabase/functions/_shared/leadPlan";

// Shared links always point at the live site, never at a private preview.
const FORM_ORIGIN = "https://matango.ai";
const DELIVERY: Record<string, string> = { waiting: "Waiting for HubSpot", sending: "Sending to HubSpot", sent: "In HubSpot", failed: "HubSpot refused" };
const RULE_LABELS: [keyof Omit<LeadRules, "mode">, string][] = [
  ["work_email", "Uses a work email"],
  ["company", "Gives a company name"],
  ["near_term", "Needs it within 3 months"],
];

interface Props { campaign: { id: string; name: string }; offer: string; businessName: string; onUseLink: (url: string) => void }

/** A campaign's sign-up form, its qualification rules, and the leads it brought in. */
export default function CampaignLeads({ campaign, offer, businessName, onUseLink }: Props) {
  const qc = useQueryClient();
  const page = useQuery({
    queryKey: ["campaign-form-settings", campaign.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("landing_pages").select("slug,content,is_published").eq("campaign_id", campaign.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const leads = useQuery({
    queryKey: ["campaign-leads", campaign.id],
    queryFn: async () => {
      const { data, error, count } = await supabase.from("leads")
        .select("id,name,email,company,form_answers,qualified_at,qualification_gaps,created_at,crm_deliveries(status,error)", { count: "exact" })
        .eq("campaign_id", campaign.id).order("created_at", { ascending: false }).order("id").limit(50);
      if (error) throw error;
      return { rows: data, total: count ?? data.length };
    },
  });
  const [form, setForm] = useState<LeadForm | null>(null);
  useEffect(() => {
    if (!page.isSuccess) return;
    const saved = page.data?.content as unknown as LeadForm | undefined;
    setForm(saved ?? { business_name: businessName, headline: offer.slice(0, 160) || campaign.name.slice(0, 160), intro: "", button: "Send my details", privacy_url: "", rules: DEFAULT_RULES });
    // Only a newly loaded form replaces what is being typed.
  }, [page.isSuccess, page.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = useMutation({
    mutationFn: (body: Record<string, unknown>) => callEdgeFunction("campaign-leads", body),
    onSuccess: () => { for (const key of ["campaign-form-settings", "campaign-leads", "campaigns", "leads"]) qc.invalidateQueries({ queryKey: [key] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const save = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const publish = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === "publish";
    act.mutate({ action: "save-form", campaign_id: campaign.id, form, is_published: publish },
      { onSuccess: () => toast.success(publish ? "The form is on and accepting leads." : "The form is saved and switched off.") });
  };
  const set = <K extends keyof LeadForm>(key: K, value: LeadForm[K]) => setForm((f) => f && { ...f, [key]: value });
  const live = !!page.data?.is_published;
  const link = page.data?.slug ? `${FORM_ORIGIN}/f/${page.data.slug}` : "";

  return <>
    <section aria-label="Lead form" className="border rounded-xl bg-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Lead form</h3>
        {page.isSuccess && <span className="text-xs rounded-full border px-2.5 py-1">{live ? "On" : "Off"}</span>}
      </div>
      {page.error ? <p role="alert">The lead form could not be loaded.</p> : !form ? <p>Loading form…</p> : (
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="lead-business">Business name</Label><Input id="lead-business" required maxLength={120} value={form.business_name} onChange={(e) => set("business_name", e.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="lead-button">Button text</Label><Input id="lead-button" required maxLength={40} value={form.button} onChange={(e) => set("button", e.target.value)} /></div>
          </div>
          <div className="space-y-2"><Label htmlFor="lead-headline">Form headline</Label><Input id="lead-headline" required maxLength={160} value={form.headline} onChange={(e) => set("headline", e.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="lead-intro">Introduction</Label><Textarea id="lead-intro" maxLength={600} value={form.intro} onChange={(e) => set("intro", e.target.value)} /></div>
          <div className="space-y-2"><Label htmlFor="lead-privacy">Your privacy policy link</Label><Input id="lead-privacy" type="url" required maxLength={500} placeholder="https://yourbusiness.com/privacy" value={form.privacy_url} onChange={(e) => set("privacy_url", e.target.value)} /></div>
          <div className="space-y-2">
            <Label htmlFor="lead-mode">Which leads are qualified?</Label>
            <select id="lead-mode" value={form.rules.mode} onChange={(e) => set("rules", { ...form.rules, mode: e.target.value as LeadMode })} className="h-10 w-full rounded-md border border-input bg-background px-3 text-base md:text-sm">
              <option value="rules">Leads that meet my rules</option>
              <option value="manual">Only leads I approve</option>
              <option value="everyone">Everyone who signs up</option>
            </select>
          </div>
          {form.rules.mode === "rules" && <fieldset className="space-y-2"><legend className="text-sm font-medium mb-2">A qualified lead</legend>
            {RULE_LABELS.map(([key, label]) => <label key={key} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.rules[key]} onChange={(e) => set("rules", { ...form.rules, [key]: e.target.checked })} />{label}</label>)}
          </fieldset>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" value="publish" disabled={act.isPending}>{live ? "Save form" : "Turn on form"}</Button>
            <Button type="submit" value="off" variant="outline" disabled={act.isPending}>{live ? "Turn off form" : "Save without turning on"}</Button>
          </div>
        </form>
      )}
      {live && <div className="space-y-2 border-t pt-4">
        <p className="text-sm break-all">{link}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => navigator.clipboard.writeText(link).then(() => toast.success("Form link copied."), () => toast.error("The link could not be copied."))}>Copy form link</Button>
          <Button variant="outline" onClick={() => onUseLink(link)}>Use as landing page</Button>
          <Button variant="outline" asChild><a href={`/f/${page.data!.slug}`} target="_blank" rel="noopener noreferrer">Open form</a></Button>
        </div>
      </div>}
    </section>

    <section aria-label="Campaign leads" className="border rounded-xl bg-card p-5 space-y-4">
      <div><h3 className="font-semibold">Leads ({leads.data?.total ?? 0})</h3>
        <p className="mt-1 text-xs text-muted-foreground">HubSpot is not connected yet. Qualified leads are kept here until it is.</p></div>
      {leads.isLoading ? <p>Loading leads…</p> : leads.error ? <p role="alert">Leads could not be loaded.</p> : !leads.data?.rows.length ? <p className="text-sm text-muted-foreground">No leads yet. Turn on the form and share its link.</p> : (
        <ul className="divide-y">
          {leads.data.rows.map((lead) => {
            const timeline = (lead.form_answers as { timeline?: Timeline } | null)?.timeline;
            const delivery = lead.crm_deliveries[0];
            return <li key={lead.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="font-medium">{lead.name}</p>
                <p className="text-sm text-muted-foreground break-words">{[lead.email, lead.company, timeline && TIMELINES[timeline]].filter(Boolean).join(" · ")}</p>
                <p className="mt-1 text-xs">{lead.qualified_at ? `Qualified${delivery ? ` · ${DELIVERY[delivery.status] ?? delivery.status}` : ""}` : `Not qualified: ${lead.qualification_gaps.join(", ")}`}</p>
                {delivery?.error && <p className="text-xs text-destructive">{delivery.error}</p>}
              </div>
              {!lead.qualified_at && <Button size="sm" variant="outline" disabled={act.isPending} aria-label={`Mark ${lead.name} qualified`} onClick={() => act.mutate({ action: "qualify", lead_id: lead.id })}>Mark qualified</Button>}
            </li>;
          })}
        </ul>
      )}
      {(leads.data?.total ?? 0) > 50 && <p className="text-xs text-muted-foreground">Showing the 50 most recent leads. All of them are on the Leads page.</p>}
    </section>
  </>;
}
