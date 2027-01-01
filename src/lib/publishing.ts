// Rules for choosing, timing and checking posts before they are scheduled.

export type ReviewStatus = "needs_review" | "approved" | "changes_requested";

export const CHANNELS = {
  facebook: { name: "Facebook" },
  instagram: { name: "Instagram" },
} as const;
export const LATER_CHANNELS = ["TikTok", "YouTube", "LinkedIn", "X"];
export const channelName = (platform?: string | null) => CHANNELS[platform as keyof typeof CHANNELS]?.name ?? platform ?? "Channel";

export const MAX_CAPTION = 2150;

/** Times for a series: the first at the chosen moment, the rest whole days apart at the same local time. */
export function seriesTimes(start: Date, count: number, daysApart: number): Date[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i * Math.max(1, daysApart));
    return d;
  });
}

/** Only the words people should read, without directions such as "Visual:" or "Audio:". */
export function captionFromCampaignPost(content: string): string {
  const parts = content.split(/(?:^|\n)\s*\**((?:visual|video concept|concept|on-screen text|audio|image|headline|subject|hook|caption|copy|text|body|post)[^:\n]{0,20}):\**\s*/i);
  if (parts.length < 3) return content.trim();
  for (let i = 1; i < parts.length; i += 2) {
    if (/^(caption|copy|text|body|post)/i.test(parts[i])) return parts[i + 1].trim();
  }
  return parts[0].trim() || content.trim();
}

export const splitHashtags = (text: string) =>
  [...new Set(text.split(/[\s,]+/).map((t) => t.replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "")).filter(Boolean))];

export interface PlannedPost { asset?: { type: string; url: string | null } | null; caption: string; hashtags: string[]; when: Date }

/** What stops a post from going to the chosen channels, in the reader's words. */
export function postProblem(post: PlannedPost, platforms: string[]): string | null {
  if (!post.asset && platforms.includes("instagram")) return "Instagram posts need a picture or video.";
  if (!post.asset && !post.caption.trim()) return "Choose content or write a caption.";
  if (post.asset?.type !== "video" && post.asset && platforms.includes("instagram") && !/\.jpe?g$/i.test(post.asset.url ?? "")) return "Instagram only accepts JPG pictures. Upload this picture as a JPG.";
  const blank = post.caption.match(/\[[^\]\n]{2,60}\]/);
  if (blank) return `Replace ${blank[0]} in the caption with your own words.`;
  if (post.caption.length + post.hashtags.join(" ").length > MAX_CAPTION) return "The caption and hashtags are too long.";
  if (platforms.includes("instagram") && post.hashtags.length > 30) return "Instagram allows up to 30 hashtags.";
  return null;
}

/** Files in Matango can be published. A link to another site cannot. */
export const isPublishableFile = (url: string | null, userId: string) => !!url?.startsWith(`${userId}/`);

interface Existing { scheduled_for: string; status: string; platforms?: string[] | null }

/** Gentle warnings; none of them blocks scheduling. */
export function scheduleWarnings(existing: Existing[], times: Date[], platforms: string[]): string[] {
  const warnings: string[] = [];
  if (times.some((t) => t.getHours() < 6)) warnings.push("Some of these go out between midnight and 6 AM, when few people are online.");
  const live = existing.filter((p) => p.status !== "cancelled" && p.status !== "failed");
  const perDay = new Map<string, number>();
  [...live.map((p) => new Date(p.scheduled_for)), ...times].forEach((t) => perDay.set(t.toDateString(), (perDay.get(t.toDateString()) ?? 0) + 1));
  if (times.some((t) => perDay.get(t.toDateString())! > 5)) warnings.push("More than 5 posts would go out on the same day.");
  const clash = live.some((p) => p.platforms?.some((x) => platforms.includes(x)) && times.some((t) => Math.abs(t.getTime() - Date.parse(p.scheduled_for)) < 3_600_000));
  if (clash) warnings.push("Another post is already scheduled for the same channel within an hour.");
  return warnings;
}

/** A date for a datetime-local field, in the reader's own time zone. */
export const toLocalInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
