import { describe, expect, it } from "vitest";
import { buildScriptToVideoPrompt } from "@/lib/video-prompt";

describe("script-to-video character consistency", () => {
  it("carries the selected character name and scene directions into the video prompt", () => {
    const prompt = buildScriptToVideoPrompt(
      {
        title: "Roof inspection",
        scenes: [{ scene_number: 1, visual_direction: "Dr. J examines the roof.", camera_direction: "Slow push in.", dialogue: "We can help." }],
      },
      { name: "Dr. J", personality: "Calm and precise" },
    );

    expect(prompt).toContain("Main character: Dr. J");
    expect(prompt).toContain("do not invent alternative names");
    expect(prompt).toContain("Character personality: Calm and precise");
    expect(prompt).toContain("Scene 1:");
    expect(prompt).toContain("Dr. J examines the roof.");
  });

  it("builds a script prompt without requiring an influencer", () => {
    const prompt = buildScriptToVideoPrompt({ title: "Product tour", scenes: [] });
    expect(prompt).toContain("Product tour");
    expect(prompt).not.toContain("Main character:");
  });
});
