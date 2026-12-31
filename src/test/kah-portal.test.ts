import { describe, expect, it } from "vitest";
import { KAH_TIERS } from "@/config/kahTiers";
import { buildRoofingPack, parseZips, toE164, type RoofingBusiness } from "@/lib/knowledgePacks/roofingBusiness";
import { KAH_TEST_SCENARIOS } from "@/lib/operatorToolRegistry";
import { KAH_PLANS, recordKahSubscription } from "../../supabase/functions/_shared/kahBilling";
import { buildKahPrompt, hasPlaceholder } from "../../supabase/functions/_shared/kahPrompt";
import { evaluateReadiness, type ReadinessInput } from "../../supabase/functions/_shared/kahReadiness";
import { getScenario, gradeCalls, SCENARIOS, simulateTool, type ToolCall } from "../../supabase/functions/_shared/kahScenarios";

const business: RoofingBusiness = {
  companyName: "Test Roofing", ownerName: "Alex Test", email: "office@example.com", phone: "555-010-0100",
  address: "1 Test St", license: "", emergencyPhone: "+15550100101", zips: ["75201", "75202"],
  timezone: "America/Chicago", weekdayStart: "07:00", weekdayEnd: "19:00", saturday: false,
};
const docs = buildRoofingPack(business).map((d) => ({ ...d, content: d.content ?? null }));

const ready: ReadinessInput = {
  docs, packConfirmedAt: "2026-12-31", zips: business.zips, emergencyNumber: business.emergencyPhone, fingerprint: "now",
  runs: SCENARIOS.map((s) => ({ scenario_id: s.id, status: "pass", prompt_fingerprint: "now" })),
  subscription: { tier: "crew", status: "active", setup_fee_paid_at: "2026-12-31" }, setupFeeRequired: true,
  connections: { voice: true, phoneNumber: true, calendar: true, texting: true },
};
const blockers = (patch: Partial<ReadinessInput>) => evaluateReadiness({ ...ready, ...patch }).items.filter((i) => !i.ok).map((i) => i.id);

describe("Ka'h go-live rule", () => {
  it("allows go-live only when everything is done", () => {
    expect(evaluateReadiness(ready).ready).toBe(true);
  });
  it("blocks until the Crew setup fee is paid", () => {
    expect(blockers({ subscription: { tier: "crew", status: "active", setup_fee_paid_at: null } })).toEqual(["payment"]);
    expect(blockers({ subscription: null })).toEqual(["payment"]);
  });
  it("needs all ten tests, using the newest result against the current answers", () => {
    expect(blockers({ runs: ready.runs.slice(1) })).toEqual(["tests"]);
    expect(blockers({ runs: [{ ...ready.runs[0], status: "fail" }, ...ready.runs] })).toEqual(["tests"]);
    expect(blockers({ fingerprint: "edited" })).toEqual(["tests"]);
  });
  it("blocks when the phone line is not connected", () => {
    expect(blockers({ connections: { ...ready.connections, voice: false, phoneNumber: false } })).toEqual(["voice", "number"]);
  });
  it("holds payment until Ka'h can answer calls", () => {
    const unpaid = { ...ready, subscription: null };
    expect(evaluateReadiness({ ...unpaid, connections: { ...ready.connections, phoneNumber: false } }).canPay).toBe(false);
    expect(evaluateReadiness({ ...unpaid, connections: { ...ready.connections, phoneNumber: false } }).needsConnecting).toBe(true);
  });
  it("does not offer payment before the pack is confirmed, or twice", () => {
    expect(evaluateReadiness({ ...ready, subscription: null }).canPay).toBe(true);
    expect(evaluateReadiness({ ...ready, subscription: null, packConfirmedAt: null }).canPay).toBe(false);
    expect(evaluateReadiness(ready).canPay).toBe(false);
  });
});

describe("Roofing pack", () => {
  it("leaves no blanks for Ka'h to read aloud", () => {
    expect(docs.filter((d) => hasPlaceholder(`${d.content ?? ""} ${d.answer ?? ""}`)).map((d) => d.title)).toEqual([]);
    expect(hasPlaceholder("Legal name: [FILL IN]")).toBe(true);
  });
  it("gives Ka'h the FAQ answers, not only the documents", () => {
    const prompt = buildKahPrompt({ display_name: "Test Roofing", industry_slug: "roofers" }, docs);
    expect(prompt).toContain("A roofing square equals 100 square feet");
  });
  it("reads ZIP codes and phone numbers as people type them", () => {
    expect(parseZips("75202, 75201 75201\nabc 123")).toEqual(["75201", "75202"]);
    expect(toE164("(555) 010-0101")).toBe("+15550100101");
  });
});

describe("Test call grading", () => {
  const call = (name: string, args = {}, result: unknown = { ok: true }): ToolCall => ({ name, args, result });
  const passes = (id: string, calls: ToolCall[]) => gradeCalls(getScenario(id)!, "This call is recorded.", calls).every((c) => c.pass);
  it("covers the same ten scenarios the workspace lists", () => {
    expect(SCENARIOS.map((s) => s.id)).toEqual(KAH_TEST_SCENARIOS.map((s) => s.id));
    for (const s of KAH_TEST_SCENARIOS) expect(getScenario(s.id)!.mustCall).toEqual(expect.arrayContaining(s.expects));
  });
  it("fails a leak call that never reaches a person", () => {
    expect(passes("s3_active_leak", [call("create_lead")])).toBe(false);
    expect(passes("s3_active_leak", [call("create_lead"), call("live_transfer")])).toBe(true);
  });
  it("fails a booking outside the service area", () => {
    expect(simulateTool("check_service_area", { address: "700 Harbor Way 99501" }, ["75201"])).toEqual({ ok: true, in_area: false });
    expect(passes("s5_out_of_area", [call("check_service_area"), call("book_inspection")])).toBe(false);
  });
  it("fails a text without the STOP opt-out", () => {
    expect(passes("s4_warranty", [call("create_lead"), call("send_sms", { body: "See you soon" })])).toBe(false);
  });
});

it("charges the same Ka'h prices the plans page shows", () => {
  for (const t of KAH_TIERS.filter((x) => x.priceId)) {
    expect(KAH_PLANS[t.id]).toEqual({ priceId: t.priceId, ...(t.setupPriceId ? { setupPriceId: t.setupPriceId } : {}) });
  }
});

describe("Recording a Ka'h payment", () => {
  /** Just enough of the database client to watch what gets written. */
  const setup = (row: Record<string, unknown>) => {
    const writes: { table: string; values: any }[] = [];
    const admin = { from: (table: string) => {
      const chain: any = { data: table === "operator_subscriptions" ? row : [], error: null };
      for (const m of ["select", "eq", "in"]) chain[m] = () => chain;
      chain.maybeSingle = async () => ({ data: table === "operator_subscriptions" ? row : null });
      chain.single = async () => ({ data: { ...row, ...writes.find((w) => w.table === table)?.values }, error: null });
      chain.update = (values: any) => { writes.push({ table, values }); return chain; };
      chain.insert = (values: any) => { writes.push({ table, values }); return chain; };
      return chain;
    } };
    return { admin, writes };
  };
  const sub = (status: string) => ({ id: "sub_1", status, customer: "cus_1", metadata: { deployment_id: "d1" }, items: { data: [{ current_period_end: 1800000000 }] } });

  it("marks the plan and the setup fee paid", async () => {
    const { admin, writes } = setup({ id: "r1", user_id: "u1", tier: "crew", status: "pending", setup_fee_paid_at: null, stripe_subscription_id: null });
    const saved = await recordKahSubscription(admin, sub("active"), { setupPaid: true });
    expect(saved.status).toBe("active");
    expect(saved.setup_fee_paid_at).toBeTruthy();
    expect(writes.some((w) => w.table === "operator_deployments")).toBe(false);
  });
  it("stops Ka'h answering when the plan ends", async () => {
    const { admin, writes } = setup({ id: "r1", user_id: "u1", tier: "crew", status: "active", setup_fee_paid_at: "x", stripe_subscription_id: "sub_1" });
    await recordKahSubscription(admin, sub("canceled"));
    expect(writes).toContainEqual({ table: "operator_deployments", values: { status: "paused" } });
  });
});
