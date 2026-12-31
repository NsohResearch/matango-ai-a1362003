import { describe, expect, it } from "vitest";
import { normalizeVideoLink, videoFileExtension } from "@/lib/video-asset";

describe("video asset links", () => {
  it("accepts external HTTP(S) URLs", () => {
    expect(normalizeVideoLink(" https://example.com/video.mp4 ")).toBe("https://example.com/video.mp4");
  });

  it("accepts internal root-relative URLs", () => {
    expect(normalizeVideoLink("/videos/welcome.mp4")).toBe("/videos/welcome.mp4");
  });

  it("rejects unsafe or empty links", () => {
    expect(() => normalizeVideoLink("javascript:alert(1)")).toThrow("Only HTTP, HTTPS");
    expect(() => normalizeVideoLink("not-a-url")).toThrow("Enter a full HTTP(S) URL");
    expect(() => normalizeVideoLink(" ")).toThrow("Enter a video URL");
  });

  it("uses a safe file extension for uploaded videos", () => {
    expect(videoFileExtension("Launch.MP4")).toBe("mp4");
    expect(videoFileExtension("no-extension")).toBe("mp4");
  });
});
