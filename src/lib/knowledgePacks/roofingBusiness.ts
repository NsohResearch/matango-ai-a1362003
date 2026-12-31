import { z } from "zod";
import { ROOFERS_PACK, type SeedDoc } from "./roofers";

const phone = z.string().trim().regex(/^\+?[\d\s().-]{10,20}$/, "Enter a phone number with area code");
const time = z.string().regex(/^\d{2}:\d{2}$/, "Choose a time");

export const roofingBusinessSchema = z.object({
  companyName: z.string().trim().min(2, "Enter your company name").max(120),
  ownerName: z.string().trim().min(2, "Enter the owner or manager's name").max(120),
  email: z.string().trim().email("Enter a valid email").max(200),
  phone,
  address: z.string().trim().min(5, "Enter your office address").max(300),
  license: z.string().trim().max(80),
  emergencyPhone: phone,
  zips: z.string().transform(parseZips).refine((z) => z.length > 0, "Add at least one 5-digit ZIP code"),
  timezone: z.string().min(1),
  weekdayStart: time,
  weekdayEnd: time,
  saturday: z.boolean(),
});

export type RoofingBusinessForm = z.input<typeof roofingBusinessSchema>;
export type RoofingBusiness = z.output<typeof roofingBusinessSchema>;

export function parseZips(text: string): string[] {
  return [...new Set(text.split(/[\s,;]+/).filter((z) => /^\d{5}$/.test(z)))].sort();
}

/** The phone service needs +1XXXXXXXXXX. */
export function toE164(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (input.trim().startsWith("+")) return `+${digits}`;
  return digits.length === 10 ? `+1${digits}` : `+${digits}`;
}

/** Pack answers that describe one business; rewritten whenever its details change. */
function businessDocs(b: RoofingBusiness): Record<string, Pick<SeedDoc, "title" | "content">> {
  return {
    "Company identity (TEMPLATE)": {
      title: "Company identity",
      content: [
        `Company name: ${b.companyName}`,
        `Owner or manager: ${b.ownerName}`,
        `Office: ${b.address}`,
        `Office phone: ${b.phone}`,
        `Office email: ${b.email}`,
        b.license ? `License number: ${b.license}` : "License number: not provided. Say the office can send proof of license and insurance.",
        "Tone: confident and warm, with no high-pressure tactics.",
      ].join("\n"),
    },
    "Routing matrix (TEMPLATE)": {
      title: "Who handles which call",
      content: [
        `Active leak or emergency: transfer to the on-call number, ${b.emergencyPhone}`,
        `Angry caller or legal threat: transfer to the on-call number, ${b.emergencyPhone}`,
        "Insurance, replacement and warranty calls: save the lead for the office team.",
        `Everything else: take a message for ${b.ownerName}.`,
      ].join("\n"),
    },
    "Service area (TEMPLATE)": {
      title: "Service area",
      content: `ZIP codes we cover: ${b.zips.join(", ")}\nWe do not work outside these ZIP codes.\nCheck every address before offering an inspection.`,
    },
  };
}

export type PackDoc = SeedDoc & { packKey: string; fromBusiness: boolean };

/** The roofing pack with this business's own details in place of the template blanks. */
export function buildRoofingPack(b: RoofingBusiness): PackDoc[] {
  const own = businessDocs(b);
  return ROOFERS_PACK.map((d) => ({
    ...d,
    ...own[d.title],
    tags: (d.tags ?? []).filter((t) => t !== "template"),
    packKey: d.title,
    fromBusiness: d.title in own,
  }));
}
