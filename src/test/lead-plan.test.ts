import { describe, expect, it } from "vitest";
import { DEFAULT_RULES, qualificationGaps } from "../../supabase/functions/_shared/leadPlan";

const lead = { email: "ana@acmeroofing.com", company: "Acme Roofing", timeline: "now" as const };

describe("campaign lead qualification", () => {
  it("qualifies a lead with a work email, a company and a near-term need", () => {
    expect(qualificationGaps(lead, DEFAULT_RULES)).toEqual([]);
  });
  it("names every rule a lead misses", () => {
    expect(qualificationGaps({ email: "ana@Gmail.com", company: " ", timeline: "exploring" }, DEFAULT_RULES))
      .toEqual(["Personal email", "No company", "No near-term need"]);
  });
  it("ignores rules the campaign switched off", () => {
    expect(qualificationGaps({ ...lead, email: "ana@yahoo.co.uk" }, { ...DEFAULT_RULES, work_email: false })).toEqual([]);
  });
  it("holds every lead when the owner approves by hand, and none when everyone qualifies", () => {
    expect(qualificationGaps(lead, { ...DEFAULT_RULES, mode: "manual" })).toHaveLength(1);
    expect(qualificationGaps({ email: "a@gmail.com", timeline: "exploring" }, { ...DEFAULT_RULES, mode: "everyone" })).toEqual([]);
  });
});
