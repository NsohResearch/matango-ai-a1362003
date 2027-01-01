import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { callEdgeFunction } from "@/lib/edge-functions";
import { TIMELINES, type LeadForm } from "../../supabase/functions/_shared/leadPlan";

/** The public sign-up form for one campaign. */
export default function CampaignForm() {
  const { slug = "" } = useParams();
  const [params] = useSearchParams();
  const [done, setDone] = useState(false);
  const form = useQuery({
    queryKey: ["campaign-form", slug],
    retry: false,
    queryFn: () => callEdgeFunction("campaign-leads", { action: "form", slug }) as Promise<Omit<LeadForm, "rules">>,
  });
  const submit = useMutation({
    mutationFn: (values: Record<string, unknown>) => callEdgeFunction("campaign-leads", { action: "submit", slug, ...values }),
    onSuccess: () => setDone(true),
  });
  useEffect(() => { if (form.data) document.title = `${form.data.headline} | ${form.data.business_name}`; }, [form.data]);

  const send = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    submit.mutate({
      ...fields,
      consent: fields.consent === "on",
      utm: Object.fromEntries(["source", "medium", "campaign", "content"].map((k) => [k, (params.get(`utm_${k}`) ?? "").slice(0, 200)])),
    });
  };

  if (form.isLoading) return <main className="min-h-screen grid place-items-center bg-background"><Loader2 aria-label="Loading" className="h-8 w-8 animate-spin text-primary" /></main>;
  if (!form.data) return <main className="min-h-screen grid place-items-center bg-background p-6 text-center"><div><h1 className="font-display text-2xl font-bold">This form is not available</h1><p className="mt-2 text-muted-foreground">Please ask the business that shared it for a new link.</p></div></main>;
  const f = form.data;
  return (
    <main className="min-h-screen bg-background px-5 py-12 sm:py-20">
      <div className="mx-auto max-w-xl">
        <p className="text-sm font-medium text-primary">{f.business_name}</p>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-balance">{done ? "Thank you" : f.headline}</h1>
        {done ? <p role="status" className="mt-4 text-muted-foreground">{f.business_name} has received your details.</p> : <>
          {f.intro && <p className="mt-4 whitespace-pre-wrap text-muted-foreground">{f.intro}</p>}
          <form onSubmit={send} className="mt-8 space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="first_name">First name</Label><Input id="first_name" name="first_name" autoComplete="given-name" required maxLength={80} /></div>
              <div className="space-y-2"><Label htmlFor="last_name">Last name</Label><Input id="last_name" name="last_name" autoComplete="family-name" required maxLength={80} /></div>
              <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" autoComplete="email" required maxLength={255} /></div>
              <div className="space-y-2"><Label htmlFor="phone">Phone (optional)</Label><Input id="phone" name="phone" type="tel" autoComplete="tel" maxLength={40} /></div>
              <div className="space-y-2"><Label htmlFor="company">Company (optional)</Label><Input id="company" name="company" autoComplete="organization" maxLength={160} /></div>
              <div className="space-y-2"><Label htmlFor="job_title">Job title (optional)</Label><Input id="job_title" name="job_title" autoComplete="organization-title" maxLength={120} /></div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="timeline">When do you need this?</Label>
              <select id="timeline" name="timeline" required defaultValue="" className="h-10 w-full rounded-md border border-input bg-background px-3 text-base md:text-sm">
                <option value="" disabled>Choose one</option>
                {Object.entries(TIMELINES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            <div className="space-y-2"><Label htmlFor="message">Anything we should know? (optional)</Label><Textarea id="message" name="message" maxLength={2000} /></div>
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" name="consent" required className="mt-1" />
              <span>I agree that {f.business_name} may keep these details and contact me about this request. <a href={f.privacy_url} target="_blank" rel="noopener noreferrer" className="underline">Privacy policy</a></span>
            </label>
            {submit.error && <p role="alert" className="text-sm text-destructive">{submit.error.message}</p>}
            <Button type="submit" size="lg" className="w-full" disabled={submit.isPending}>{submit.isPending ? "Sending…" : f.button}</Button>
          </form>
        </>}
      </div>
    </main>
  );
}
