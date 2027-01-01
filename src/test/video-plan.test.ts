import { describe, expect, it } from "vitest";
import { allowedQualities, clipPrompt, OMNI, pickModel, planClips, priceVideo, scenesFromScript, SEEDANCE, totalSeconds, VEO, versionsOf } from "@/lib/video-studio";

const script = {
  title: "Roof inspection", duration: 30,
  scenes: [5, 7, 8, 6, 4].map((duration_seconds, i) => ({ duration_seconds, visual_direction: `Shot ${i + 1}`, dialogue: "We can help.", camera_direction: "Slow push in" })),
};

describe("video rules", () => {
  it("films a 30-second script as clips the model can make, without losing time", () => {
    const clips = planClips({ mode: "text-to-video", engine: "standard", quality: "720P", scenes: scenesFromScript(script), merge: true });
    expect(clips.map((c) => c.duration)).toEqual([12, 14, 4]);
    expect(totalSeconds(clips)).toBe(30);
  });

  it("gives every storyboard scene its own clip and fades both sides of a fade", () => {
    const clips = planClips({ mode: "text-to-video", engine: "standard", quality: "720P", scenes: [{ prompt: "a", duration: 3, transition: "fade" }, { prompt: "b", duration: 5 }] });
    expect(clips.map((c) => [c.duration, c.fadeIn, c.fadeOut])).toEqual([[3, false, true], [5, true, false]]);
  });

  it("charges the listed credit prices by length and quality", () => {
    const v = { mode: "image-to-video", engine: "standard", seconds: 10 } as const;
    expect(priceVideo({ ...v, quality: "PREVIEW_LOW" })).toBe(12); // 12 per 5s, half price
    expect(priceVideo({ ...v, quality: "720P" })).toBe(80); // 40 per 5s
    expect(priceVideo({ ...v, quality: "1080P" })).toBe(120);
    expect(priceVideo({ ...v, quality: "720P", lipSync: true })).toBe(105); // lip-sync is 25
    expect(priceVideo({ ...v, mode: "text-to-video", quality: "720P" })).toBe(70); // 70 per 10s
  });

  it("uses the premium engine only for Cinematic finals", () => {
    expect(pickModel("text-to-video", "cinematic", "720P")).toBe(VEO);
    expect(pickModel("text-to-video", "cinematic", "PREVIEW_LOW")).toBe(OMNI);
    expect(pickModel("audio-to-video", "standard", "720P")).toBe(SEEDANCE);
  });

  it("limits quality by plan: Free 720p, Creator 1080p, Agency 4K", () => {
    expect(allowedQualities("free")).toEqual(["PREVIEW_LOW", "720P"]);
    expect(allowedQualities("basic")).toContain("1080P");
    expect(allowedQualities("basic")).not.toContain("4K");
    expect(allowedQualities("agency")).toContain("4K");
    expect(allowedQualities("enterprise")).toContain("4K");
  });

  it("carries the influencer's exact name and picture into every clip", () => {
    const clips = planClips({ mode: "text-to-video", engine: "standard", quality: "720P", scenes: scenesFromScript(script), merge: true });
    for (const clip of clips) {
      const prompt = clipPrompt(clip, { style: {}, format: "SQUARE_1_1", character: { name: "Dr. J", personality: "Calm", hasPicture: true } });
      expect(prompt).toContain("Main character: Dr. J");
      expect(prompt).toContain("Dr. J is the person in the reference picture");
      expect(prompt).toContain("Dr. J says: We can help.");
    }
  });

  it("lists the original and all its retakes as versions", () => {
    const job = (id: string, retake_parent_id: string | null) => ({ id, retake_parent_id, created_at: id });
    const jobs = [job("1", null), job("2", "1"), job("3", "2"), job("4", null)];
    expect(versionsOf(jobs, "3").map((j) => j.id)).toEqual(["1", "2", "3"]);
  });
});
