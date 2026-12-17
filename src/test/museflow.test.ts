import { describe, expect, it } from "vitest";
import {
  buildMuseFlowWorkflow,
  nearestMuseFlowDuration,
  parseMatangoScenes,
  summarizeMuseFlowReturn,
} from "@/lib/museflow";

const recipe = {
  title: "Storm damage inspection",
  aspectRatio: "9:16" as const,
  styleLock: "Documentary realism, natural daylight.",
  characterLock: "Ka'h: professional roofing specialist in a navy jacket.",
  setLock: "Residential roof and driveway.",
  negativePrompt: "warped roof, unreadable text",
  scenes: [{
    scene_number: 1,
    duration_seconds: 7,
    dialogue: "Storm damage should not wait.",
    visual_direction: "A roofing specialist examines missing shingles after a storm.",
    camera_direction: "Slow push in from a wide shot.",
  }],
};

describe("MuseFlow workflow handoff", () => {
  it("builds connected image and video nodes with an ordered timeline", () => {
    const file = buildMuseFlowWorkflow(recipe);
    const nodes = file.workflow.nodes;
    const edges = file.workflow.edges;
    const timeline = nodes.find((node) => node.type === "timeline");

    expect(file.format).toBe("26flow-workflow");
    expect(file.version).toBe(1);
    expect(nodes.filter((node) => node.type === "generateImage")).toHaveLength(1);
    expect(nodes.filter((node) => node.type === "generateVideo")).toHaveLength(1);
    expect(timeline?.data.clipOrder).toEqual(["scene-1-video"]);
    expect(timeline?.data.durations).toEqual({ "scene-1-video": 6 });
    expect(edges).toContainEqual(expect.objectContaining({
      source: "scene-1-image",
      sourcePort: "image",
      target: "scene-1-video",
      targetPort: "reference",
    }));
    expect(edges).toContainEqual(expect.objectContaining({
      source: "scene-1-video-prompt",
      target: "scene-1-video",
      targetPort: "prompt",
    }));
  });

  it("enables continuity after the first video scene", () => {
    const file = buildMuseFlowWorkflow({
      ...recipe,
      scenes: [recipe.scenes[0], { ...recipe.scenes[0], scene_number: 2 }],
    });
    const videos = file.workflow.nodes.filter((node) => node.type === "generateVideo");
    expect(videos.map((node) => node.data.continuity)).toEqual([false, true]);
  });

  it("uses MuseFlow's supported duration choices", () => {
    expect(nearestMuseFlowDuration(1)).toBe(5);
    expect(nearestMuseFlowDuration(7)).toBe(6);
    expect(nearestMuseFlowDuration(30)).toBe(10);
  });

  it("rejects scripts without visual scene content", () => {
    expect(parseMatangoScenes([{ scene_number: 1, dialogue: "Voice only" }])).toEqual([]);
  });

  it("summarizes returned generation results without retaining media", () => {
    const file = buildMuseFlowWorkflow(recipe);
    const video = file.workflow.nodes.find((node) => node.type === "generateVideo");
    if (video) video.data.asset = { url: "data:video/webm;base64,AAAA" };
    const summary = summarizeMuseFlowReturn(file);
    expect(summary.generatedVideos).toBe(1);
    expect(summary.generatedImages).toBe(0);
    expect(summary.timelineSeconds).toBe(6);
  });

  it("rejects unrelated JSON files", () => {
    expect(() => summarizeMuseFlowReturn({ hello: "world" })).toThrow("missing its nodes or connections");
  });
});
