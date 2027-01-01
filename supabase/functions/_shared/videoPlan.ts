// The rules for making a video: which built-in model runs, how a script becomes
// clips, what it costs and what each clip is told. Pure code, used by the app
// for estimates and by the video service for the real thing.
import { estimateCredits } from "./credits.ts";

export type VideoMode = "text-to-video" | "image-to-video" | "audio-to-video" | "retake";
export type VideoEngine = "standard" | "cinematic";
export type VideoQuality = "PREVIEW_LOW" | "720P" | "1080P" | "4K";
export type Transition = "cut" | "fade";

export interface Scene {
  prompt: string;
  duration: number;
  camera?: string;
  dialogue?: string;
  overlay?: string;
  /** How this scene leads into the next one. */
  transition?: Transition;
}

export interface VideoStyle {
  background?: string;
  music_mood?: string;
  captions?: boolean;
  camera_angle?: string;
  lens_type?: string;
  depth_of_field?: string;
  camera_motion?: string;
  speed?: string;
  color_grading?: string;
}

export interface Character { name?: string | null; personality?: string | null; hasPicture?: boolean }

export const OMNI = "google/gemini-omni-1.2-flash";
export const VEO = "google/veo-3.1";
export const SEEDANCE = "bytedance/seedance-2.5";
export type VideoModel = typeof OMNI | typeof VEO | typeof SEEDANCE;

export const MAX_SCENES = 12;
export const MAX_TOTAL_SECONDS = 120;
export const MAX_AUDIO_SECONDS = 30;
export const CINEMATIC_MULTIPLIER = 2;
export const DIRECTOR_CREDITS = estimateCredits("script-generate");

const PLANS = ["free", "basic", "agency", "enterprise"];
const QUALITY_PLAN: Record<VideoQuality, string> = { PREVIEW_LOW: "free", "720P": "free", "1080P": "basic", "4K": "agency" };
const rank = (plan: string) => Math.max(0, PLANS.indexOf(plan));

export const isAgencyPlan = (plan: string) => rank(plan) >= rank("agency");
export const allowedQualities = (plan: string) =>
  (Object.keys(QUALITY_PLAN) as VideoQuality[]).filter((q) => rank(plan) >= rank(QUALITY_PLAN[q]));

/** The models film in 9:16 or 16:9; the other shapes are centre cuts of those. */
export const FRAMES: Record<string, { base: "9:16" | "16:9"; cut: [number, number] | null }> = {
  VERTICAL_9_16: { base: "9:16", cut: null },
  PORTRAIT_4_5: { base: "9:16", cut: [4, 5] },
  SQUARE_1_1: { base: "9:16", cut: [1, 1] },
  LANDSCAPE_16_9: { base: "16:9", cut: null },
  EMBED_4_3: { base: "16:9", cut: [4, 3] },
};

export function pickModel(mode: VideoMode, engine: VideoEngine, quality: VideoQuality): VideoModel {
  if (mode === "audio-to-video") return SEEDANCE;
  if (mode !== "retake" && engine === "cinematic" && quality !== "PREVIEW_LOW") return VEO;
  return OMNI;
}

export type Resolution = "360p" | "480p" | "720p" | "1080p" | "4k";
export function resolutionFor(model: VideoModel, quality: VideoQuality): Resolution {
  if (quality === "PREVIEW_LOW") return model === SEEDANCE ? "480p" : "360p";
  return quality === "4K" ? "4k" : quality === "1080P" ? "1080p" : "720p";
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export const maxClipSeconds = (model: VideoModel) => model === VEO ? 8 : model === SEEDANCE ? MAX_AUDIO_SECONDS : 15;

function fitSeconds(model: VideoModel, seconds: number, quality: VideoQuality, withPictures: boolean): number {
  const s = Math.ceil(Number(seconds) || 0);
  if (model === SEEDANCE) return clamp(s, 4, MAX_AUDIO_SECONDS);
  if (model === OMNI) return clamp(s, 3, 15);
  if (quality !== "720P" || withPictures) return 8;
  return s <= 4 ? 4 : s <= 6 ? 6 : 8;
}

export interface Clip { scenes: Scene[]; duration: number; fadeIn: boolean; fadeOut: boolean }

export interface PlanInput {
  mode: VideoMode;
  engine: VideoEngine;
  quality: VideoQuality;
  scenes: Scene[];
  /** A script's short scenes share a clip; storyboard scenes each get their own. */
  merge?: boolean;
  /** Reference pictures (not a first frame) limit the cinematic model to 8-second clips. */
  withPictures?: boolean;
}

export function planClips(p: PlanInput): Clip[] {
  const model = pickModel(p.mode, p.engine, p.quality);
  const groups: Scene[][] = [];
  for (const scene of p.scenes) {
    const last = groups[groups.length - 1];
    const total = last?.reduce((sum, s) => sum + s.duration, 0) ?? 0;
    if (p.merge && last && total + scene.duration <= maxClipSeconds(model)) last.push(scene);
    else groups.push([scene]);
  }
  const fades = (g?: Scene[]) => g?.[g.length - 1].transition === "fade";
  return groups.map((scenes, i) => ({
    scenes,
    duration: fitSeconds(model, scenes.reduce((sum, s) => sum + s.duration, 0), p.quality, !!p.withPictures),
    fadeIn: i > 0 && fades(groups[i - 1]),
    fadeOut: i < groups.length - 1 && fades(scenes),
  }));
}

export const totalSeconds = (clips: { duration: number }[]) => clips.reduce((sum, c) => sum + c.duration, 0);

export function priceVideo(v: { mode: VideoMode; engine: VideoEngine; quality: VideoQuality; seconds: number; lipSync?: boolean }): number {
  const kind = { "text-to-video": "script-to-video", "image-to-video": "image-to-video", "audio-to-video": "audio-to-video", retake: "video-retake" } as const;
  const preview = v.quality === "PREVIEW_LOW";
  const q = preview ? "preview_low" : v.quality === "4K" ? "pro_4k" : v.quality === "1080P" ? "hd_1080p" : undefined;
  const base = estimateCredits(`${kind[v.mode]}-${preview ? "preview" : "final"}`, v.seconds, q);
  return base * (pickModel(v.mode, v.engine, v.quality) === VEO ? CINEMATIC_MULTIPLIER : 1) + (v.lipSync ? estimateCredits("lip-sync") : 0);
}

// ── Scripts ──────────────────────────────────────────────

export interface ScriptScene {
  visual_direction?: string; camera_direction?: string; dialogue?: string; text_overlay?: string; duration_seconds?: number;
}

export function scenesFromScript(script: { title?: string | null; duration?: number | null; scenes?: unknown }): Scene[] {
  const rows = (Array.isArray(script.scenes) ? script.scenes : []) as ScriptScene[];
  const scenes = rows.map((s) => ({
    prompt: s.visual_direction?.trim() || s.text_overlay?.trim() || script.title?.trim() || "",
    camera: s.camera_direction?.trim() || undefined,
    dialogue: s.dialogue?.trim() || undefined,
    overlay: s.text_overlay?.trim() || undefined,
    duration: clamp(Math.round(Number(s.duration_seconds) || (script.duration || 15) / rows.length), 1, 15),
  })).filter((s) => s.prompt || s.dialogue);
  if (scenes.length) return scenes;
  return script.title?.trim() ? [{ prompt: script.title.trim(), duration: clamp(script.duration || 8, 3, 15) }] : [];
}

// ── Instructions for one clip ────────────────────────────

const LOOKS: Record<string, Record<string, string>> = {
  background: { studio: "Setting: a clean professional studio.", abstract: "Setting: an abstract designed backdrop.", lifestyle: "Setting: a natural everyday location.", "product-demo": "Setting: a product demonstration, with the product clearly visible." },
  camera_angle: { "low-angle": "Low camera angle.", "high-angle": "High camera angle.", dutch: "Tilted Dutch camera angle.", "birds-eye": "Bird's-eye view from directly above.", "worms-eye": "Worm's-eye view from the ground." },
  lens_type: { wide: "Wide-angle 24mm lens.", telephoto: "85mm telephoto lens.", macro: "Macro lens, extreme detail.", fisheye: "Fisheye lens.", anamorphic: "Anamorphic lens with widescreen flares." },
  depth_of_field: { shallow: "Shallow depth of field, blurred background.", deep: "Deep focus, everything sharp." },
  camera_motion: { static: "The camera stays still.", "push-in": "The camera slowly pushes in.", pan: "The camera pans smoothly.", handheld: "Handheld camera with natural movement.", steadicam: "Floating steadicam movement.", dolly: "Smooth dolly move.", crane: "Sweeping crane move.", drone: "Aerial drone shot." },
  speed: { slow: "Slow motion.", timelapse: "Time-lapse." },
  color_grading: { cinematic: "Warm cinematic colour grade.", cool: "Cool blue colour grade.", vintage: "Vintage film colours and grain.", noir: "Black-and-white film noir.", vivid: "Vivid saturated colours.", desaturated: "Muted, desaturated colours." },
};
const MUSIC: Record<string, string> = { minimal: "minimal and quiet", cinematic: "cinematic", upbeat: "upbeat", professional: "professional corporate" };

export function clipPrompt(clip: Clip, o: { style: VideoStyle; format: string; character?: Character | null; part?: [number, number]; pictures?: "first-frame" | "references" }): string {
  const name = o.character?.name?.trim();
  const speaker = name || "The speaker";
  const lines: string[] = [];
  if (name) {
    lines.push(`Main character: ${name}. Use this exact name for this person and do not invent another.${o.character?.hasPicture ? ` ${name} is the person in the reference picture: keep the face, hair and clothing identical.` : ""}${o.character?.personality?.trim() ? ` Personality: ${o.character.personality.trim()}.` : ""}`);
  }
  if (o.pictures === "first-frame") lines.push("The picture is the first frame. Animate it without changing who or what is in it.");
  if (o.pictures === "references" && !o.character?.hasPicture) lines.push("Use the people, products and places in the reference pictures, looking exactly the same.");
  clip.scenes.forEach((s, i) => {
    const text = [
      s.prompt.trim(),
      s.camera && `Camera: ${s.camera}`,
      s.dialogue && `${speaker} says: ${s.dialogue}`,
      s.overlay && o.style.captions && `On-screen text: ${s.overlay}`,
    ].filter(Boolean).join("\n");
    lines.push(clip.scenes.length > 1 ? `Shot ${i + 1}, about ${s.duration} seconds:\n${text}` : text);
  });
  for (const [key, looks] of Object.entries(LOOKS)) {
    const text = looks[String(o.style[key as keyof VideoStyle] ?? "")];
    if (text) lines.push(text);
  }
  if (MUSIC[o.style.music_mood ?? ""]) lines.push(`Background music: ${MUSIC[o.style.music_mood!]}, low under any speech.`);
  lines.push(o.style.captions ? "Show the spoken words as clean, correctly spelled captions near the centre-bottom." : "No captions or on-screen text.");
  if (FRAMES[o.format]?.cut) lines.push("Keep faces, products and any text close to the centre of the frame, because the edges will be cut off.");
  if (clip.fadeIn) lines.push("Start on black and fade in quickly.");
  if (clip.fadeOut) lines.push("Fade to black in the last half second.");
  if (o.part && o.part[1] > 1) lines.push(`This is part ${o.part[0]} of ${o.part[1]} of one video: keep the same look, light, voice and music style throughout.`);
  return lines.join("\n\n");
}

export interface Keep { style: boolean; lighting: boolean; character: boolean }
export function retakePrompt(change: string, range: { start: number; end: number; duration: number }, keep: Keep): string {
  const whole = range.start <= 0 && range.end >= range.duration;
  const kept = [keep.style && "visual style", keep.lighting && "lighting", keep.character && "people, faces and clothing"].filter(Boolean).join(", ");
  return [
    whole ? "Edit this video." : `Edit this video. Only change what happens between second ${range.start} and second ${range.end}. Leave everything before and after exactly as it is.`,
    `The change: ${change.trim()}`,
    kept && `Keep the same ${kept}.`,
    "Keep the spoken words, the timing and everything not mentioned the same.",
  ].filter(Boolean).join("\n");
}
