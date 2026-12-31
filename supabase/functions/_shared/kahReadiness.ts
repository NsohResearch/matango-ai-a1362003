// Decides whether Ka'h may answer real calls. Pure, so the rule is tested.
import { hasPlaceholder, type PromptDoc } from "./kahPrompt.ts";
import { SCENARIOS } from "./kahScenarios.ts";

export const REQUIRED_CATEGORIES = [
  "identity", "services_pricing", "service_area", "insurance", "materials", "warranties", "faqs", "policies", "team",
];

export const PAID_STATUSES = ["active", "trialing", "past_due"];

export interface ReadinessInput {
  docs: PromptDoc[];
  packConfirmedAt: string | null;
  zips: string[];
  emergencyNumber: string | null;
  fingerprint: string;
  /** Automatic results, newest first. */
  runs: { scenario_id: string; status: string; prompt_fingerprint: string | null }[];
  subscription: { tier: string; status: string; setup_fee_paid_at: string | null } | null;
  /** True when the plan has a one-time setup fee. */
  setupFeeRequired: boolean;
  connections: { voice: boolean; phoneNumber: boolean; calendar: boolean; texting: boolean };
}

export interface ReadinessItem {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
  /** Who has to act: the roofing business or Matango. */
  owner: "business" | "matango";
}

/** Scenario ids whose newest automatic result passed against the current instructions. */
export function currentPasses(runs: ReadinessInput["runs"], fingerprint: string): string[] {
  const newest = new Map<string, ReadinessInput["runs"][number]>();
  for (const r of runs) if (!newest.has(r.scenario_id)) newest.set(r.scenario_id, r);
  return SCENARIOS.map((s) => s.id).filter((id) => {
    const r = newest.get(id);
    return r?.status === "pass" && r.prompt_fingerprint === fingerprint;
  });
}

export function packProblems(docs: PromptDoc[]): { missing: string[]; unfinished: string[] } {
  const present = new Set(docs.map((d) => d.category));
  return {
    missing: REQUIRED_CATEGORIES.filter((c) => !present.has(c)),
    unfinished: docs.filter((d) => hasPlaceholder(`${d.content ?? ""} ${d.answer ?? ""}`)).map((d) => d.title),
  };
}

export function evaluateReadiness(i: ReadinessInput): { ready: boolean; canPay: boolean; needsConnecting: boolean; items: ReadinessItem[] } {
  const { missing, unfinished } = packProblems(i.docs);
  const packLoaded = missing.length === 0 && unfinished.length === 0;
  const passes = currentPasses(i.runs, i.fingerprint).length;
  const paid = !!i.subscription && PAID_STATUSES.includes(i.subscription.status);
  const setupPaid = !i.setupFeeRequired || !!i.subscription?.setup_fee_paid_at;

  const items: ReadinessItem[] = [
    { id: "pack", owner: "business", label: "Roofing pack loaded", ok: packLoaded,
      detail: packLoaded ? `${i.docs.length} answers and policies loaded`
        : missing.length ? `${missing.length} topics still missing` : `${unfinished.length} answers still have blanks to fill in` },
    { id: "confirmed", owner: "business", label: "Answers confirmed as true", ok: packLoaded && !!i.packConfirmedAt,
      detail: i.packConfirmedAt ? "Confirmed by the business" : "Review the answers and confirm them" },
    { id: "area", owner: "business", label: "Service area set", ok: i.zips.length > 0,
      detail: i.zips.length ? `${i.zips.length} ZIP codes` : "Add at least one ZIP code" },
    { id: "transfer", owner: "business", label: "Emergency number set", ok: !!i.emergencyNumber,
      detail: i.emergencyNumber ? "Active leaks go to your on-call number" : "Add the number for active leaks" },
    { id: "tests", owner: "business", label: "All ten test calls passed", ok: passes === SCENARIOS.length,
      detail: `${passes} of ${SCENARIOS.length} passed with your current answers` },
    { id: "payment", owner: "business", label: "Plan and setup fee paid", ok: paid && setupPaid,
      detail: paid ? (setupPaid ? "Paid" : "The setup fee is still unpaid") : "Not paid yet" },
    { id: "voice", owner: "matango", label: "Phone voice connected", ok: i.connections.voice, detail: i.connections.voice ? "Connected" : "Matango sets this up" },
    { id: "number", owner: "matango", label: "Phone number routed to Ka'h", ok: i.connections.phoneNumber, detail: i.connections.phoneNumber ? "Connected" : "Matango assigns this" },
    { id: "calendar", owner: "matango", label: "Calendar connected", ok: i.connections.calendar, detail: i.connections.calendar ? "Connected" : "Needed before Ka'h can book inspections" },
    { id: "texting", owner: "matango", label: "Text messages connected", ok: i.connections.texting, detail: i.connections.texting ? "Connected" : "Needed for confirmations and missed-call texts" },
  ];
  return {
    ready: items.every((x) => x.ok),
    // Payment comes last: nobody pays before Ka'h can answer their calls.
    canPay: !paid && items.every((x) => x.ok || x.id === "payment"),
    // The business has done its part and is waiting for Matango.
    needsConnecting: items.every((x) => x.ok || x.id === "payment" || x.owner === "matango") && items.some((x) => !x.ok && x.owner === "matango"),
    items,
  };
}
