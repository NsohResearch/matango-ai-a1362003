import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ChevronDown, Circle, Loader2, Play, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { callEdgeFunction } from "@/lib/edge-functions";
import { SCENARIOS, type Check } from "../../../supabase/functions/_shared/kahScenarios";

const STUCK_AFTER_MS = 7 * 60_000;
const AT_ONCE = 5;

type State = "none" | "running" | "pass" | "fail" | "error";

/** Runs the ten roofing test calls and shows what Ka'h said in each. */
export default function ScenarioRunner({ deploymentId, onFinished }: { deploymentId: string; onFinished?: () => void }) {
  const qc = useQueryClient();
  const key = ["scenario-runs", deploymentId];
  const [queued, setQueued] = useState<string[]>([]);

  const runs = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.from("operator_test_runs")
        .select("id,scenario_id,status,score,transcript,notes,checks,created_at")
        .eq("deployment_id", deploymentId).eq("source", "automatic")
        .order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      const newest = new Map<string, (typeof data)[number]>();
      for (const r of data) if (!newest.has(r.scenario_id)) newest.set(r.scenario_id, r);
      return newest;
    },
    refetchInterval: (q) => ([...(q.state.data?.values() ?? [])].some(isRunning) ? 4000 : false),
  });

  const run = useMutation({
    mutationFn: async (ids: string[]) => {
      setQueued(ids);
      const waiting = [...ids];
      const worker = async () => {
        for (let id = waiting.shift(); id; id = waiting.shift()) {
          const { run_id } = await callEdgeFunction("kah-scenario-run", { deployment_id: deploymentId, scenario_id: id });
          setQueued((q) => q.filter((x) => x !== id));
          await qc.invalidateQueries({ queryKey: key });
          await untilFinished(run_id);
          await qc.invalidateQueries({ queryKey: key });
        }
      };
      await Promise.all(Array.from({ length: Math.min(AT_ONCE, ids.length) }, worker));
    },
    onError: (e: Error) => toast.error(e.message),
    onSettled: () => { setQueued([]); qc.invalidateQueries({ queryKey: key }); onFinished?.(); },
  });

  const stateOf = (id: string): State => {
    if (queued.includes(id)) return "running";
    const r = runs.data?.get(id);
    if (!r) return "none";
    if (r.status === "running") return isRunning(r) ? "running" : "error";
    return r.status as State;
  };
  const passed = SCENARIOS.filter((s) => stateOf(s.id) === "pass").length;
  const toRetry = SCENARIOS.filter((s) => ["fail", "error", "none"].includes(stateOf(s.id))).map((s) => s.id);
  const busy = run.isPending || SCENARIOS.some((s) => stateOf(s.id) === "running");

  if (runs.isError) return <p role="alert" className="text-sm text-destructive">Test results didn't load. Refresh the page to try again.</p>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-[220px] flex-1">
          <p className="text-sm font-medium" aria-live="polite">{passed} of {SCENARIOS.length} test calls passed</p>
          <Progress value={(passed / SCENARIOS.length) * 100} className="mt-2 h-2" aria-label="Test calls passed" />
        </div>
        <div className="flex gap-2">
          {passed > 0 && toRetry.length > 0 && (
            <Button variant="outline" disabled={busy} onClick={() => run.mutate(toRetry)}>Run the {toRetry.length} left</Button>
          )}
          <Button disabled={busy || runs.isLoading} onClick={() => run.mutate(SCENARIOS.map((s) => s.id))}>
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Play className="mr-2 h-4 w-4" />}
            {busy ? "Running test calls" : "Run all ten"}
          </Button>
        </div>
      </div>

      <ul className="divide-y rounded-lg border bg-card">
        {SCENARIOS.map((s) => {
          const state = stateOf(s.id);
          const r = runs.data?.get(s.id);
          const checks = (r?.checks ?? []) as unknown as Check[];
          const missed = checks.filter((c) => !c.pass);
          return (
            <Collapsible key={s.id} asChild>
              <li className="p-4">
                <div className="flex items-center gap-3">
                  <StateIcon state={state} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{s.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {state === "none" && "Not run yet"}
                      {state === "running" && "On the call"}
                      {state === "pass" && `Passed all ${checks.length} checks`}
                      {state === "fail" && `Missed ${missed.length} of ${checks.length} checks`}
                      {state === "error" && (r?.notes ?? "This test call was interrupted. Run it again.")}
                    </p>
                  </div>
                  {state !== "none" && state !== "running" && (
                    <Button variant="ghost" size="sm" disabled={busy} aria-label={`Run again: ${s.label}`} onClick={() => run.mutate([s.id])}>Run again</Button>
                  )}
                  {r?.transcript && (
                    <CollapsibleTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label={`Show the call: ${s.label}`} className="[&[data-state=open]>svg]:rotate-180">
                        <ChevronDown className="h-4 w-4 transition-transform" />
                      </Button>
                    </CollapsibleTrigger>
                  )}
                </div>
                {state === "fail" && (
                  <ul className="mt-2 space-y-1 pl-8 text-xs text-destructive">
                    {missed.map((c) => <li key={c.label}>{c.label}{c.detail ? `: ${c.detail}` : ""}</li>)}
                  </ul>
                )}
                <CollapsibleContent>
                  <div className="mt-3 max-h-96 space-y-2 overflow-y-auto rounded-md bg-muted/50 p-4 text-sm">
                    {(r?.transcript ?? "").split(/\n(?=Ka'h: |Caller: )/).map((line, i) => {
                      const [who, ...rest] = line.split(": ");
                      return <p key={i}><span className="font-medium">{who}</span> <span className="text-muted-foreground">{rest.join(": ")}</span></p>;
                    })}
                  </div>
                </CollapsibleContent>
              </li>
            </Collapsible>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground">
        These are written practice calls with a simulated caller. They check what Ka'h says and does; they don't test sound quality or your phone line, and nothing is booked or texted.
      </p>
    </div>
  );
}

function isRunning(r: { status: string; created_at: string }) {
  return r.status === "running" && Date.now() - new Date(r.created_at).getTime() < STUCK_AFTER_MS;
}

async function untilFinished(runId: string) {
  const deadline = Date.now() + STUCK_AFTER_MS;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 4000));
    const { data } = await supabase.from("operator_test_runs").select("status").eq("id", runId).maybeSingle();
    if (data && data.status !== "running") return;
  }
}

function StateIcon({ state }: { state: State }) {
  if (state === "pass") return <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" aria-label="Passed" />;
  if (state === "fail" || state === "error") return <XCircle className="h-5 w-5 shrink-0 text-destructive" aria-label="Not passed" />;
  if (state === "running") return <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary" aria-label="Running" />;
  return <Circle className="h-5 w-5 shrink-0 text-muted-foreground" aria-label="Not run" />;
}
