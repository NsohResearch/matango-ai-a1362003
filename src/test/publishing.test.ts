import { afterEach, describe, expect, it, vi } from "vitest";
import { ChannelError, publish, readResults, sharedChannels, signInUrl, UnconfirmedError } from "../../supabase/functions/_shared/channels";
import { nativeScenes, returnedMedia, buildAAOCrewWorkflow } from "@/lib/aaocrew";
import { captionFromCampaignPost, postProblem, scheduleWarnings, seriesTimes, splitHashtags } from "@/lib/publishing";

const calls: { url: string; body: string }[] = [];
/** Answers each request in turn the way Meta does. */
function meta(...answers: (object | Error)[]) {
  calls.length = 0;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, body: String(init?.body ?? "") });
    const answer = answers.shift();
    if (answer instanceof Error) throw answer;
    return new Response(JSON.stringify(answer), { status: answer && "error" in answer ? 400 : 200 });
  }));
}
afterEach(() => vi.unstubAllGlobals());
AbortSignal.timeout ??= () => new AbortController().signal; // jsdom lacks it
const noWait = async () => {};
const post = { accountId: "17", token: "t", caption: "Storm ready", media: { kind: "video" as const, url: "https://files/v.mp4" } };

describe("publishing to channels", () => {
  it("prepares an Instagram video, waits for it, then publishes it once", async () => {
    meta({ id: "c1" }, { status_code: "IN_PROGRESS" }, { status_code: "FINISHED" }, { id: "m1" }, { permalink: "https://instagram.com/reel/1" });
    expect(await publish({ ...post, platform: "instagram" }, noWait)).toEqual({ state: "published", id: "m1", permalink: "https://instagram.com/reel/1" });
    expect(calls.filter((c) => c.url.endsWith("/17/media_publish"))).toHaveLength(1);
  });

  it("continues an Instagram video that is still being prepared instead of uploading it again", async () => {
    meta(...Array(6).fill({ status_code: "IN_PROGRESS" }));
    expect(await publish({ ...post, platform: "instagram", ref: "c1" }, noWait)).toEqual({ state: "processing", ref: "c1" });
    expect(calls.some((c) => c.url.endsWith("/17/media"))).toBe(false);
  });

  it("does not call a lost answer a failure, because the post may be online", async () => {
    meta(new TypeError("connection reset"));
    await expect(publish({ ...post, platform: "facebook" })).rejects.toBeInstanceOf(UnconfirmedError);
  });

  it("asks for a reconnect when the sign-in has ended", async () => {
    meta({ error: { code: 190, message: "Session has expired" } });
    const error = await publish({ ...post, platform: "facebook" }).catch((e) => e);
    expect(error).toBeInstanceOf(ChannelError);
    expect(error.reconnect).toBe(true);
  });

  it("leaves out results the channel does not report", async () => {
    meta({ data: [{ name: "views", values: [{ value: 120 }] }, { name: "likes", total_value: { value: 9 } }] });
    expect(await readResults("instagram", "m1", "t")).toEqual({ views: 120, likes: 9 });
  });
});

describe("connecting channels", () => {
  const app = { id: "app", secret: "s", configs: { instagram: "ig-config", facebook: "fb-config" } };
  const back = "https://matango.ai/social-callback";

  it("connects every Instagram account shared, without needing a Facebook Page", async () => {
    meta({ access_token: "business-key" }, { data: [{ id: "17", username: "roofco" }, { id: "18", username: "roofco_tx" }] });
    expect(await sharedChannels("instagram", app, back, "code")).toEqual([
      { platform: "instagram", id: "17", name: "roofco", token: "business-key" },
      { platform: "instagram", id: "18", name: "roofco_tx", token: "business-key" },
    ]);
    expect(calls.some((c) => c.url.includes("/me/accounts"))).toBe(false);
  });
  it("offers the Instagram login and asks only for what the Instagram setup lists", () => {
    const q = new URL(signInUrl("instagram", app, back, "st")).searchParams;
    expect(Object.fromEntries(q)).toMatchObject({ config_id: "ig-config", redirect_uri: back, response_type: "code", prompt: "login", state: "st" });
    expect(q.has("scope")).toBe(false);
  });
  it("connects each Facebook Page with its own lasting key", async () => {
    meta({ access_token: "short" }, { access_token: "long" }, { data: [{ id: "5", name: "Roof Co", access_token: "page-key" }, { id: "6", name: "View only" }] });
    expect(await sharedChannels("facebook", app, back, "code")).toEqual([{ platform: "facebook", id: "5", name: "Roof Co", token: "page-key" }]);
    expect(calls[1].url).toContain("fb_exchange_token=short");
  });
});

describe("choosing and timing posts", () => {
  it("spaces a series by whole days at the same local time", () => {
    const times = seriesTimes(new Date(2027, 2, 12, 10, 0), 3, 2);
    expect(times.map((t) => [t.getDate(), t.getHours()])).toEqual([[12, 10], [14, 10], [16, 10]]);
  });
  it("keeps only the caption of a generated campaign post", () => {
    expect(captionFromCampaignPost("Visual: Fast montage.\n\nCaption: The wait is over.\nBook today: it is free.")).toBe("The wait is over.\nBook today: it is free.");
    expect(captionFromCampaignPost("We are open. Call us.")).toBe("We are open. Call us.");
  });
  it("stops posts the channel would refuse", () => {
    const base = { caption: "Hi", hashtags: [], when: new Date() };
    expect(postProblem(base, ["instagram"])).toMatch(/picture or video/);
    expect(postProblem({ ...base, asset: { type: "image", url: "u/a.png" } }, ["instagram"])).toMatch(/JPG/);
    expect(postProblem({ ...base, asset: { type: "image", url: "u/a.jpg" } }, ["instagram"])).toBeNull();
    expect(postProblem(base, ["facebook"])).toBeNull();
    expect(postProblem({ ...base, caption: "Meet [Product Name] today" }, ["facebook"])).toMatch(/\[Product Name\]/);
  });
  it("warns about night posts, more than 5 a day, and the same channel within an hour", () => {
    const at = (h: number) => new Date(2027, 2, 12, h);
    const existing = [9, 11, 13, 15, 17].map((h) => ({ scheduled_for: at(h).toISOString(), status: "scheduled", platforms: ["facebook"] }));
    expect(scheduleWarnings(existing, [at(2)], ["instagram"])).toHaveLength(2);
    expect(scheduleWarnings(existing.slice(0, 1), [at(9)], ["facebook"])).toHaveLength(1);
    expect(scheduleWarnings(existing.slice(0, 1), [at(12)], ["facebook"])).toEqual([]);
  });
  it("cleans hashtags", () => expect(splitHashtags("#Roof, storm-ready #Roof")).toEqual(["Roof", "stormready"]));
});

describe("content coming back from AAOCrew", () => {
  const file = (nodes: object[]) => ({ format: "26flow-workflow", version: 1, workflow: { nodes, edges: [] } });
  it("brings in finished clips rather than the pictures they came from, and counts what is missing", () => {
    const { media, notIncluded } = returnedMedia(file([
      { id: "a", type: "generateImage", data: { asset: { url: "data:image/png;base64,AA" } } },
      { id: "b", type: "generateVideo", data: { sceneLabel: "Scene 1", asset: { url: "data:video/mp4;base64,AA" } } },
      { id: "c", type: "generateVideo", data: { asset: { url: "https://cdn.example/expired.mp4" } } },
      { id: "d", type: "generateVideo", data: {} },
    ]));
    expect(media).toEqual([{ nodeId: "b", kind: "video", label: "Scene 1", dataUrl: "data:video/mp4;base64,AA" }]);
    expect(notIncluded).toBe(1);
  });
  it("keeps the workflow's person and style when Matango makes the video", () => {
    const definition = buildAAOCrewWorkflow({ title: "T", aspectRatio: "9:16", styleLock: "Warm film", characterName: "Dr. J", characterAliases: ["Marcus"], characterLock: "Green jacket", setLock: "", negativePrompt: "", scenes: [{ visual_direction: "x" }] });
    const [scene] = nativeScenes([{ prompt: "Marcus waves", duration: 5, dialogue: "I am Marcus" }], definition);
    expect(scene.prompt).toContain("Dr. J waves");
    expect(scene.prompt).toContain("Green jacket");
    expect(scene.prompt).toContain("Warm film");
    expect(scene.dialogue).toBe("I am Dr. J");
  });
});
