import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import matangoIcon from "@/assets/matango-icon.png";
import kahImg from "@/assets/aao-kah-receptionist.jpg";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import ScenarioRunner from "@/components/operator/ScenarioRunner";
import BusinessStep from "@/components/portal/BusinessStep";
import LaunchStep from "@/components/portal/LaunchStep";
import PackStep from "@/components/portal/PackStep";
import PayStep from "@/components/portal/PayStep";
import { Button } from "@/components/ui/button";
import { KAH_TIERS } from "@/config/kahTiers";
import { useAuth } from "@/hooks/useAuth";
import { businessOf, configOf, useRoofingPortal } from "@/hooks/useRoofingPortal";
import { cn } from "@/lib/utils";

const STEPS = [
  { id: "business", label: "Your business", title: "Tell Ka'h about your business" },
  { id: "pack", label: "Roofing pack", title: "What Ka'h will tell callers" },
  { id: "tests", label: "Test calls", title: "See how Ka'h handles ten calls" },
  { id: "pay", label: "Payment", title: "Hire Ka'h" },
  { id: "launch", label: "Go live", title: "Before Ka'h answers" },
] as const;
type StepId = (typeof STEPS)[number]["id"];

export default function RoofingPortal() {
  const { user, loading } = useAuth();
  useEffect(() => { document.title = "Hire Ka'h for your roofing company | Matango"; }, []);
  if (loading) return <Waiting />;
  return user ? <Portal /> : <Welcome />;
}

function Waiting() {
  return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-7 w-7 animate-spin text-primary" aria-label="Loading" /></div>;
}

function usePlan() {
  const [params] = useSearchParams();
  const wanted = params.get("plan");
  return KAH_TIERS.find((t) => t.id === wanted && t.priceId) ?? KAH_TIERS.find((t) => t.id === "crew")!;
}

function Welcome() {
  const tier = usePlan();
  const next = encodeURIComponent(`/portal/roofing${tier.id === "crew" ? "" : `?plan=${tier.id}`}`);
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main>
        <section className="bg-emerald-950 px-6 pb-20 pt-32">
          <div className="container mx-auto grid max-w-5xl items-center gap-12 md:grid-cols-[1fr_300px]">
            <div>
              <h1 className="font-display text-4xl font-semibold leading-tight text-cream-50 md:text-6xl">Put Ka'h on your roofing company's phones</h1>
              <p className="mt-6 max-w-xl text-lg text-cream-100/80">
                Set up your account, load the roofing pack and run ten practice calls for free. You pay only when Ka'h is ready to answer your calls.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button asChild size="lg"><Link to={`/auth?mode=signup&next=${next}`}>Create your account</Link></Button>
                <Button asChild size="lg" variant="outline"><Link to={`/auth?next=${next}`}>Sign in</Link></Button>
              </div>
            </div>
            <img src={kahImg} alt="Ka'h, your receptionist" width={768} height={768} className="aspect-[4/5] w-full max-w-[300px] rounded-lg object-cover" />
          </div>
        </section>
        <section className="px-6 py-20">
          <div className="container mx-auto grid max-w-5xl gap-12 md:grid-cols-[1fr_300px]">
            <ol className="space-y-6">
              {["Enter your company details, hours and ZIP codes", "Load the roofing pack and correct anything that isn't true for you", "Run ten practice calls and read every word", "Matango connects your phone line, calendar and texting", "Pay for your plan, and Ka'h starts answering"].map((s, i) => (
                <li key={s} className="flex gap-5 border-b pb-6 last:border-0">
                  <span className="font-display text-3xl leading-none text-primary">{i + 1}</span><span className="pt-1">{s}</span>
                </li>
              ))}
            </ol>
            <div>
              <h2 className="font-display text-3xl font-semibold">{tier.name}</h2>
              <p className="mt-3 text-2xl font-semibold">${tier.price.toLocaleString("en-US")} <span className="text-base font-normal text-muted-foreground">a month</span></p>
              {tier.setupFee && <p className="mt-1 text-muted-foreground">plus ${tier.setupFee.toLocaleString("en-US")} one-time setup</p>}
              <p className="mt-4 text-sm">{tier.calls}</p>
              <Button asChild variant="link" className="mt-4 h-auto p-0"><Link to="/operators/kah/pricing">Compare plans</Link></Button>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

function Portal() {
  const { user, signOut } = useAuth();
  const [params, setParams] = useSearchParams();
  const portal = useRoofingPortal();
  const chosen = usePlan();
  const { deployment, docs, status } = portal;
  const checkout = params.get("checkout");

  useEffect(() => {
    if (!checkout || !status.data) return;
    const paid = status.data.items.find((i) => i.id === "payment")?.ok;
    if (checkout === "success") {
      if (paid) toast.success("Payment received. Ka'h is ready to go live.");
      else toast.message("Your payment is still being confirmed. Check again in a minute.");
    } else toast.message("Payment cancelled. Nothing was charged.");
    setParams((p) => { p.delete("checkout"); return p; }, { replace: true });
  }, [checkout, status.data, setParams]);

  if (deployment.isLoading || (deployment.data && docs.isLoading)) return <Waiting />;

  const dep = deployment.data ?? null;
  const business = dep && businessOf(dep);
  const ok = (id: string) => !!status.data?.items.find((i) => i.id === id)?.ok;
  const done: Record<StepId, boolean> = {
    business: !!business, pack: ok("pack") && ok("confirmed"), tests: ok("tests"), pay: ok("payment"), launch: status.data?.status === "live",
  };
  const next = STEPS.find((s) => !done[s.id])?.id ?? "launch";
  const requested = STEPS.find((s) => s.id === params.get("step"))?.id;
  const step: StepId = !business ? "business" : requested ?? next;
  const locked = (id: StepId) => id !== "business" && (!business || (id === "tests" && !docs.data?.length));
  const go = (id: StepId) => { setParams((p) => { p.set("step", id); return p; }); window.scrollTo(0, 0); };
  const say = { onError: (e: Error) => { toast.error(e.message); } };
  const tier = KAH_TIERS.find((t) => t.id === status.data?.subscription?.tier && ok("payment")) ?? chosen;
  const failed = deployment.isError || docs.isError || ((step === "pay" || step === "launch") && status.isError);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
          <Link to="/" className="flex items-center gap-2">
            <img src={matangoIcon} alt="" className="h-8 w-8 rounded-lg" />
            <span className="font-display text-lg font-semibold">matango.ai</span>
          </Link>
          <div className="flex min-w-0 items-center gap-3">
            <span className="hidden truncate text-sm text-muted-foreground sm:block">{dep?.display_name ?? user?.email}</span>
            <Button variant="ghost" size="sm" onClick={() => signOut()}>Sign out</Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto grid max-w-6xl gap-8 px-6 py-8 md:grid-cols-[220px_1fr] md:gap-14 md:py-14">
        <nav aria-label="Setup steps" className="min-w-0">
          <ol className="flex gap-1 overflow-x-auto md:flex-col">
            {STEPS.map((s, i) => (
              <li key={s.id} className="shrink-0">
                <button type="button" disabled={locked(s.id)} aria-current={step === s.id ? "step" : undefined} onClick={() => go(s.id)}
                  className={cn("flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm transition-colors disabled:opacity-50",
                    step === s.id ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground enabled:hover:bg-muted")}>
                  <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs", done[s.id] && "border-primary bg-primary text-primary-foreground")}>
                    {done[s.id] ? <Check className="h-3.5 w-3.5" aria-label="Done" /> : i + 1}
                  </span>
                  {s.label}
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <main className="min-w-0">
          <h1 className="font-display text-3xl font-semibold md:text-4xl">{STEPS.find((s) => s.id === step)!.title}</h1>
          <div className="mt-8">
            {failed ? (
              <div role="alert" className="rounded-lg border bg-card p-6">
                <p>This page didn't load.</p>
                <Button className="mt-4" variant="outline" onClick={() => portal.refresh()}>Try again</Button>
              </div>
            ) : step === "business" ? (
              <BusinessStep key={dep?.id ?? "new"} initial={business} email={user?.email ?? ""} saving={portal.saveBusiness.isPending}
                onSave={(b) => portal.saveBusiness.mutate(b, { ...say, onSuccess: () => go("pack") })} />
            ) : step === "pack" ? (
              <PackStep docs={docs.data ?? []} confirmed={!!configOf(dep).pack_confirmed_at} loadingPack={portal.loadPack.isPending}
                busy={portal.saveDoc.isPending || portal.removeDoc.isPending || portal.confirmPack.isPending}
                onLoad={() => portal.loadPack.mutate(undefined, say)}
                onSaveDoc={(doc, text) => portal.saveDoc.mutateAsync({ doc, text }).then(() => toast.success("Answer saved"), say.onError)}
                onRemoveDoc={(doc) => portal.removeDoc.mutate(doc, say)}
                onConfirm={() => portal.confirmPack.mutate(undefined, { ...say, onSuccess: () => go("tests") })}
                onNext={() => go("tests")} />
            ) : step === "tests" ? (
              <div className="space-y-6">
                {docs.data?.length ? <ScenarioRunner deploymentId={dep!.id} onFinished={portal.refresh} />
                  : <p className="text-muted-foreground">Load the roofing pack first.</p>}
                {status.data && !status.isFetching && !done.tests && <p className="text-sm text-muted-foreground">{status.data.items.find((i) => i.id === "tests")?.detail}. Changing an answer means running the calls again.</p>}
                <div className="flex justify-end border-t pt-6"><Button size="lg" variant={done.tests ? "default" : "outline"} onClick={() => go("pay")}>Continue to payment</Button></div>
              </div>
            ) : !status.data ? (
              <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Loading" />
            ) : step === "pay" ? (
              <PayStep tier={tier} deploymentId={dep!.id} status={status.data} onNext={() => go("launch")} onRefresh={portal.refresh} />
            ) : (
              <LaunchStep status={status.data} busy={portal.setLive.isPending} onSetLive={(live) => portal.setLive.mutate(live, say)} />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
