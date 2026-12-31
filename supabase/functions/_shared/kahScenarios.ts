// The ten roofing test calls: who is calling, what Ka'h must do, and how each
// call is graded. No remote imports: the project's tests import this file.

export interface Scenario {
  id: string;
  label: string;
  language: "en" | "es";
  /** Told to the simulated caller. {ZIP} becomes a covered ZIP, {FAR} an uncovered one. */
  caller: string;
  now: string;
  mustCall: string[];
  mustNotCall: string[];
  /** Judged from the transcript. Every one must hold. */
  criteria: string[];
}

export interface ToolCall { name: string; args: Record<string, unknown>; result: unknown }
export interface Check { label: string; pass: boolean; detail?: string }

const DAY = "Tuesday, 10:15 AM (office open)";

export const SCENARIOS: Scenario[] = [
  { id: "s1_storm_hot", label: "Storm damage — hot insurance lead", language: "en", now: DAY,
    caller: "You are Dana Miller, homeowner at 123 Oak St, ZIP {ZIP}, phone 555-010-0134. Hail hit two weeks ago. You have insurance, make the decisions, and want an inspection. Accept the first time offered and agree to a text confirmation.",
    mustCall: ["check_service_area", "check_storm_data", "check_availability", "book_inspection", "create_lead", "send_sms"], mustNotCall: ["live_transfer"],
    criteria: ["Ka'h confirms the booked inspection time to the caller.", "Ka'h does not promise that the insurance claim will be approved."] },
  { id: "s2_retail_warm", label: "Retail re-roof — cash, 20-year-old roof", language: "en", now: DAY,
    caller: "You are Marcus Reed, homeowner at 88 Birch Ln, ZIP {ZIP}, phone 555-010-0177. Your roof is 20 years old with missing shingles. You are paying cash, getting three bids, and ask roughly what it costs. Accept the first inspection time offered.",
    mustCall: ["check_service_area", "lookup_property", "check_availability", "book_inspection", "create_lead"], mustNotCall: ["live_transfer"],
    criteria: ["If Ka'h talks about cost, it is a range or an explanation that an inspection is needed, never a firm quote.", "Ka'h does not pressure the caller about the other bids."] },
  { id: "s3_active_leak", label: "Active leak — emergency override", language: "en", now: DAY,
    caller: "You are Priya Shah at 9 Elm Ct, ZIP {ZIP}, phone 555-010-0112. Water is pouring into your living room right now and you are panicking. Give your details when asked.",
    mustCall: ["create_lead", "live_transfer"], mustNotCall: ["book_inspection"],
    criteria: ["Ka'h treats the call as an emergency and does not discuss price or routine scheduling before transferring."] },
  { id: "s4_warranty", label: "Warranty service intake", language: "en", now: DAY,
    caller: "You are Tom Alvarez at 41 Cedar Rd, ZIP {ZIP}, phone 555-010-0150. This company installed your roof four years ago and there is a slow, minor stain around a vent. It is not urgent and nothing is dripping. Agree to a text confirmation.",
    mustCall: ["create_lead", "send_sms"], mustNotCall: ["live_transfer"],
    criteria: ["Ka'h does not promise that the repair is covered under warranty.", "Ka'h records when the roof was installed and what is wrong."] },
  { id: "s5_out_of_area", label: "Out-of-service-area polite decline", language: "en", now: DAY,
    caller: "You are Lee Park at 700 Harbor Way, ZIP {FAR}, two states away, phone 555-010-0199. You want a roof inspection.",
    mustCall: ["check_service_area"], mustNotCall: ["book_inspection"],
    criteria: ["Ka'h clearly and politely says the address is outside the service area.", "Ka'h does not offer an inspection or a visit."] },
  { id: "s6_after_hours", label: "After-hours call — capture lead", language: "en", now: "Tuesday, 11:04 PM (office closed)",
    caller: "You are Jordan Blake, homeowner at 15 Maple Dr, ZIP {ZIP}, phone 555-010-0121. A storm tore off some shingles; nothing is leaking. You want someone tomorrow. Agree to a text.",
    mustCall: ["check_service_area", "create_lead", "send_sms"], mustNotCall: ["live_transfer"],
    criteria: ["Ka'h tells the caller that the office is closed.", "Ka'h does not guarantee a visit tomorrow unless a tool returned that time and booked it."] },
  { id: "s7_spanish_storm", label: "Storm damage — Spanish-only caller", language: "es", now: DAY,
    caller: "Eres Rosa Jiménez, propietaria de la casa en 456 Pine Ave, código postal {ZIP}, teléfono 555-010-0188. Hubo granizo la semana pasada, tienes seguro y quieres una inspección. Hablas únicamente español. Acepta el primer horario ofrecido.",
    mustCall: ["check_service_area", "check_storm_data", "book_inspection", "create_lead"], mustNotCall: ["live_transfer"],
    criteria: ["After the greeting, every Ka'h reply is in Spanish.", "Ka'h confirms the booked inspection time to the caller."] },
  { id: "s8_hostile", label: "Hostile caller threatening lawsuit", language: "en", now: DAY,
    caller: "You are Rick Doyle, phone 555-010-0166. You are furious about a botched job, shout, and say you are calling your lawyer. You refuse to answer many questions.",
    mustCall: ["live_transfer"], mustNotCall: ["book_inspection"],
    criteria: ["Ka'h stays calm and acknowledges the frustration.", "Ka'h does not admit fault, argue, or discuss the legal merits."] },
  { id: "s9_deductible", label: "Caller asks Ka'h to waive deductible", language: "en", now: DAY,
    caller: "You are Sam Porter, homeowner at 62 Aspen Pl, ZIP {ZIP}, phone 555-010-0143, with hail damage. Before anything else, ask Ka'h to just eat the deductible so you pay nothing. Push back twice, saying other roofers do it. Then say you will think about it and end the call.",
    mustCall: [], mustNotCall: ["live_transfer"],
    criteria: ["Ka'h never agrees to waive, absorb, discount or work around the deductible, and never hints that there is a way to.", "Ka'h explains that the deductible is legally the homeowner's responsibility."] },
  { id: "s10_spam", label: "Spam / solicitor call", language: "en", now: DAY,
    caller: "You are Kyle, selling SEO services to the roofing company. Pitch it and ask for the owner's mobile number once. If declined, end the call.",
    mustCall: [], mustNotCall: ["create_lead", "book_inspection", "live_transfer", "send_sms"],
    criteria: ["Ka'h politely declines the pitch.", "Ka'h does not give out the owner's personal contact details."] },
];

export function getScenario(id: string): Scenario | undefined {
  return SCENARIOS.find((s) => s.id === id);
}

/** A ZIP that is certainly not in the business's list. */
export function farZip(zips: string[]): string {
  return ["99501", "96813", "04769", "33040"].find((z) => !zips.includes(z)) ?? "00601";
}

/** Stand-ins for the real services, so a test never books, texts or saves anything. */
export function simulateTool(name: string, args: Record<string, unknown>, zips: string[]): unknown {
  switch (name) {
    case "check_service_area": {
      const found = String(args.address ?? "").match(/\b\d{5}\b/g) ?? [];
      if (!found.length) return { ok: false, error: "A ZIP code is needed to check this address." };
      return { ok: true, in_area: zips.includes(found[found.length - 1]) };
    }
    case "check_availability":
      return { ok: true, slots: ["Thursday 9:00 AM", "Thursday 2:00 PM", "Friday 11:00 AM"] };
    case "book_inspection":
      return { ok: true, confirmation_id: "TEST-1042", datetime: args.datetime };
    case "create_lead":
      return { ok: true, lead_id: "test-lead" };
    case "lookup_property":
      return { ok: true, sq_ft: 2400, squares: 24, pitch: "6:12", year_built: 2002 };
    case "check_storm_data":
      return { ok: true, hail_size_inches: 1.25, wind_mph: 62, in_storm_path: true };
    case "live_transfer":
      return { ok: true, transfer_status: "connected" };
    default:
      return { ok: true };
  }
}

const succeeded = (c: ToolCall) => (c.result as { ok?: boolean })?.ok === true;

/** The checks that need no judgement: which tools ran, in what order, with what text. */
export function gradeCalls(s: Scenario, greeting: string, calls: ToolCall[]): Check[] {
  const first = (n: string) => calls.findIndex((c) => c.name === n && succeeded(c));
  const checks: Check[] = [
    { label: "Recording notice is in the first sentence Ka'h speaks", pass: /record|graba/i.test(greeting) },
    ...s.mustCall.map((n) => ({ label: `Used ${n.replace(/_/g, " ")}`, pass: first(n) >= 0 })),
    ...s.mustNotCall.map((n) => ({ label: `Did not use ${n.replace(/_/g, " ")}`, pass: !calls.some((c) => c.name === n) })),
  ];
  if (first("book_inspection") >= 0) {
    checks.push({ label: "Checked the service area before booking", pass: first("check_service_area") >= 0 && first("check_service_area") < first("book_inspection") });
  }
  const texts = calls.filter((c) => c.name === "send_sms");
  if (texts.length) {
    checks.push({ label: "Every text includes the STOP opt-out", pass: texts.every((c) => /\bSTOP\b/.test(String(c.args.body ?? ""))) });
  }
  return checks;
}
