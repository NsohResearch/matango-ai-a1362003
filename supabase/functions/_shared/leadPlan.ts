// Which campaign leads are qualified. Used by the app and the service, so the
// rules shown on a campaign are the rules applied to its form.
export const TIMELINES = {
  now: "Right away",
  quarter: "Within 3 months",
  later: "Later than 3 months",
  exploring: "Just researching",
} as const;
export type Timeline = keyof typeof TIMELINES;

export type LeadMode = "rules" | "manual" | "everyone";
export interface LeadRules { mode: LeadMode; work_email: boolean; company: boolean; near_term: boolean }
export const DEFAULT_RULES: LeadRules = { mode: "rules", work_email: true, company: true, near_term: true };

export interface LeadForm {
  business_name: string;
  headline: string;
  intro: string;
  button: string;
  privacy_url: string;
  rules: LeadRules;
}

const PERSONAL_DOMAINS = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "ymail.com", "hotmail.com", "outlook.com", "live.com", "msn.com",
  "icloud.com", "me.com", "mac.com", "aol.com", "proton.me", "protonmail.com", "gmx.com", "gmx.net", "mail.com", "yandex.com",
]);
export const isPersonalEmail = (email: string) => {
  const domain = email.trim().toLowerCase().split("@")[1] ?? "";
  return PERSONAL_DOMAINS.has(domain) || /^(yahoo|hotmail|outlook|live)\./.test(domain);
};

/** What still keeps a lead from being qualified; empty means it is qualified. */
export function qualificationGaps(lead: { email: string; company?: string; timeline: Timeline }, rules: LeadRules): string[] {
  if (rules.mode === "everyone") return [];
  if (rules.mode === "manual") return ["Waiting for your approval"];
  return [
    rules.work_email && isPersonalEmail(lead.email) ? "Personal email" : null,
    rules.company && !lead.company?.trim() ? "No company" : null,
    rules.near_term && !["now", "quarter"].includes(lead.timeline) ? "No near-term need" : null,
  ].filter((gap): gap is string => gap !== null);
}
