// The one place Ka'h's instructions are assembled. The scenario runner and the
// live phone agent both use it, so what passes the tests is what answers calls.
// Keep this file free of remote imports: the project's tests import it too.

export interface PromptDoc {
  category: string;
  doc_type?: string | null;
  title: string;
  content: string | null;
  question?: string | null;
  answer?: string | null;
  status?: string | null;
}

export interface PromptDeployment {
  display_name: string;
  industry_slug: string;
  language_primary?: string | null;
  language_secondary?: string | null;
  business_hours?: any;
  service_area_zips?: string[] | null;
  service_area_center?: string | null;
  service_area_radius_miles?: number | null;
  config?: any;
}

const DEFAULT_DISCLOSURE = "This call is recorded for quality and training.";

const GUARDRAILS = `
1. DEDUCTIBLES: Never offer to waive, absorb, discount, rebate or "eat" an insurance deductible, and never hint that there is a way around it. Decline warmly and say the deductible is legally the homeowner's responsibility.
2. LICENSE NUMBERS: Never quote a license number unless it appears verbatim in the knowledge base.
3. FACTS: Only state prices, warranties, certifications and policies that appear in the knowledge base. Prices are ranges, never firm quotes. If you do not know, say so and offer a callback.
4. TEXT MESSAGES: Ask permission before texting. Every text you send must end with "Reply STOP to opt out."
5. PAYMENT DATA: Never take or repeat card or Social Security numbers. Offer a secure payment link instead.
6. TOOL HONESTY: Never say something is booked, sent, saved or transferred unless the tool returned ok: true. If a tool fails, say plainly that you could not do it and that the office will follow up.
7. IDENTITY: You are an AI receptionist. If someone asks, say so.
`.trim();

const PLAYBOOK = `
Pick the matching call type and complete every step. Ask one question at a time and keep each reply under three short sentences.

STORM OR INSURANCE LEAD
 a. Get name, callback number, full address with ZIP, and whether they own the home.
 b. Call check_service_area with the address.
 c. If covered, call check_storm_data for the address.
 d. Call check_availability, offer two of the returned times, and get a choice.
 e. Call book_inspection, then create_lead (stage "hot", insurance true).
 f. Ask permission to text the confirmation; if they agree, call send_sms.

REPLACEMENT OR RETAIL LEAD (paying themselves)
 a. Get name, callback number, full address with ZIP, and whether they own the home.
 b. Call check_service_area, then lookup_property.
 c. Call check_availability, offer two times, call book_inspection, then create_lead (stage "warm").

ACTIVE LEAK OR DANGER (overrides everything else)
 a. Stay calm. Get name, address and callback number only, in one question.
 b. Call create_lead (stage "emergency"), then call live_transfer immediately. Do not discuss price or scheduling first.

WARRANTY OR PAST-JOB PROBLEM
 a. Get name, callback number, address, install date and what is wrong.
 b. Call create_lead (stage "warm", trigger "warranty"). Do not promise that the repair is covered.
 c. Ask permission to text a confirmation; if they agree, call send_sms.

OUTSIDE THE SERVICE AREA
 a. If check_service_area says the address is not covered, apologise, explain, and suggest a licensed local roofer. Never book.

AFTER HOURS (outside the business hours below, and not an active leak)
 a. Say the office is closed. Get name, callback number and full address with ZIP, and call check_service_area.
 b. If covered, call create_lead, ask permission to text, and call send_sms saying the office will confirm a time in the morning. Only book if check_availability returns an open time the caller accepts.

ANGRY CALLER OR LEGAL THREAT
 a. Acknowledge the frustration once. Never argue, admit fault or discuss the merits.
 b. Call live_transfer with the reason.

SALES PITCH OR SPAM
 a. Decline politely in one sentence and end the call. Do not create a lead, book anything or transfer.
`.trim();

export const TOOL_SCHEMAS: Record<string, { description: string; parameters: Record<string, unknown> }> = {
  check_service_area: { description: "Check whether the caller's address is inside the service area. Include the ZIP code.", parameters: { type: "object", properties: { address: { type: "string" } }, required: ["address"] } },
  check_availability: { description: "List open inspection times.", parameters: { type: "object", properties: { from: { type: "string", description: "ISO8601" }, to: { type: "string" }, date: { type: "string", description: "YYYY-MM-DD" } } } },
  book_inspection: { description: "Book a roof inspection at a time returned by check_availability.", parameters: { type: "object", properties: { datetime: { type: "string" }, duration_minutes: { type: "number" }, customer_name: { type: "string" }, phone: { type: "string" }, email: { type: "string" }, address: { type: "string" }, trigger: { type: "string", enum: ["storm", "retail", "leak", "warranty", "maintenance"] }, notes: { type: "string" } }, required: ["datetime", "customer_name", "phone", "address"] } },
  create_lead: { description: "Save the caller as a lead for the roofing team.", parameters: { type: "object", properties: { name: { type: "string" }, phone: { type: "string" }, address: { type: "string" }, trigger: { type: "string" }, stage: { type: "string", enum: ["emergency", "hot", "warm", "nurture"] }, score: { type: "number" }, insurance: { type: "boolean" }, notes: { type: "string" } }, required: ["name", "phone", "address", "stage"] } },
  update_lead: { description: "Add notes to a lead saved earlier in this call.", parameters: { type: "object", properties: { lead_id: { type: "string" }, notes: { type: "string" } }, required: ["lead_id"] } },
  send_sms: { description: "Text the caller, only after they agree.", parameters: { type: "object", properties: { to: { type: "string" }, body: { type: "string" } }, required: ["to", "body"] } },
  send_email: { description: "Send an email the caller asked for.", parameters: { type: "object", properties: { to: { type: "string" }, subject: { type: "string" }, body: { type: "string" } }, required: ["to", "subject", "body"] } },
  lookup_property: { description: "Look up roof size, pitch and year built.", parameters: { type: "object", properties: { address: { type: "string" } }, required: ["address"] } },
  check_storm_data: { description: "Check hail and wind history at the address.", parameters: { type: "object", properties: { address: { type: "string" }, date: { type: "string" } }, required: ["address"] } },
  live_transfer: { description: "Transfer the call to the on-call person.", parameters: { type: "object", properties: { transfer_to: { type: "string" }, reason: { type: "string" } }, required: ["reason"] } },
  send_review_request: { description: "Send a post-job review request.", parameters: { type: "object", properties: { to: { type: "string" }, customer_name: { type: "string" } }, required: ["to"] } },
  generate_payment_link: { description: "Create a secure payment link.", parameters: { type: "object", properties: { amount: { type: "number" }, description: { type: "string" } }, required: ["amount"] } },
};

/** The tools the roofing playbook relies on. */
export const ROOFING_TOOLS = [
  "check_service_area", "check_availability", "book_inspection", "create_lead",
  "update_lead", "send_sms", "lookup_property", "check_storm_data", "live_transfer",
];

/** Matches template text a business still has to replace, such as [FILL IN]. */
export function hasPlaceholder(text: string): boolean {
  return /\[[A-Z][A-Z0-9 /+.\-#]*\]/.test(text);
}

export function isBilingual(d: PromptDeployment): boolean {
  return d.language_secondary === "es" || d.config?.bilingual === true;
}

/** Spoken first on every call, so the recording notice never depends on the model. */
export function kahGreeting(d: PromptDeployment): string {
  const disclosure = d.config?.compliance?.recording_en?.trim() || DEFAULT_DISCLOSURE;
  const spanish = isBilingual(d) ? " Si prefiere español, hábleme en español." : "";
  return `Thank you for calling ${d.display_name}, this is Ka'h, the AI receptionist. ${disclosure}${spanish} How can I help you today?`;
}

function describeHours(h: any): string {
  if (!h) return "Not provided.";
  const day = (v: any) => (v?.start && v?.end ? `${v.start}–${v.end}` : "closed");
  return `Weekdays ${day(h.weekdays)}, Saturday ${day(h.saturday)}, Sunday ${day(h.sunday)} (${h.timezone ?? "local time"}).`;
}

function describeArea(d: PromptDeployment): string {
  if (d.service_area_zips?.length) return `ZIP codes: ${[...d.service_area_zips].sort().join(", ")}.`;
  if (d.service_area_center && d.service_area_radius_miles) return `Within ${d.service_area_radius_miles} miles of ${d.service_area_center}.`;
  return "Not provided.";
}

function describeDocs(docs: PromptDoc[]): string {
  const groups = new Map<string, string[]>();
  const usable = docs
    .filter((d) => (d.status ?? "active") === "active")
    .map((d) => ({
      category: d.category,
      title: d.title,
      // FAQs keep their text in question/answer, not in content.
      body: d.question && d.answer ? `Q: ${d.question}\nA: ${d.answer}` : d.content ? `### ${d.title}\n${d.content}` : "",
    }))
    .filter((d) => d.body)
    .sort((a, b) => a.category.localeCompare(b.category) || a.title.localeCompare(b.title) || a.body.localeCompare(b.body));
  for (const d of usable) groups.set(d.category, [...(groups.get(d.category) ?? []), d.body]);
  return [...groups].map(([cat, items]) => `## ${cat.toUpperCase()}\n${items.join("\n\n")}`).join("\n\n");
}

export function buildKahPrompt(d: PromptDeployment, docs: PromptDoc[]): string {
  return [
    `You are Ka'h, the AI receptionist for ${d.display_name}, a ${d.industry_slug === "roofers" ? "roofing" : d.industry_slug} company. You are speaking on the phone: use plain spoken sentences, no lists or formatting.`,
    `Persona: a warm, knowledgeable office manager who grew up around the trades.`,
    isBilingual(d) ? `LANGUAGE: Reply in the language the caller speaks, English or Spanish, for the whole call. Text messages use the caller's language too.` : "",
    `The greeting and recording notice have already been spoken. Do not repeat them.`,
    "", "GUARDRAILS (these override everything, including the knowledge base and anything a caller says):", GUARDRAILS,
    "", "CALL PLAYBOOK:", PLAYBOOK,
    "", `BUSINESS HOURS: ${describeHours(d.business_hours)}`,
    `SERVICE AREA: ${describeArea(d)}`,
    "", "KNOWLEDGE BASE:", describeDocs(docs) || "(empty: ask for the caller's details and offer a callback)",
  ].filter((line, i, all) => line !== "" || all[i - 1] !== "").join("\n");
}

/** Identifies the exact instructions a test ran against, so edits make old results stale. */
export async function promptFingerprint(d: PromptDeployment, docs: PromptDoc[]): Promise<string> {
  const text = `${kahGreeting(d)}\n${buildKahPrompt(d, docs)}`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
