import { z } from "zod";
import type { Scene } from "@/lib/video-studio";

export const AAOCREW_FORMAT = "26flow-workflow";
export const AAOCREW_VERSION = 1;
export const AAOCREW_APP_VERSION = "0.5.2";
export const AAOCREW_INSTALL_URL = "https://github.com/bynne2602/museflow#install";
export const MUSE_AI_URL = "https://muse.ai";

export const aaoCrewAspectRatios = ["9:16", "16:9", "1:1", "4:3", "3:4"] as const;
export type AAOCrewAspectRatio = (typeof aaoCrewAspectRatios)[number];

export interface MatangoScene {
  scene_number?: number;
  duration_seconds?: number;
  duration?: number;
  dialogue?: string;
  visual_direction?: string;
  camera_direction?: string;
  text_overlay?: string;
  image_prompt?: string;
  video_prompt?: string;
  audio_direction?: string;
  negative_prompt?: string;
}

export interface AAOCrewReferenceImage {
  name: string;
  dataUrl: string;
}

export interface AAOCrewRecipe {
  title: string;
  aspectRatio: AAOCrewAspectRatio;
  styleLock: string;
  characterName?: string;
  characterAliases?: string[];
  characterLock: string;
  setLock: string;
  negativePrompt: string;
  referenceImage?: AAOCrewReferenceImage | null;
  scenes: MatangoScene[];
}

export interface AAOCrewNode {
  id: string;
  type: "prompt" | "negativePrompt" | "imageInput" | "references" | "generateImage" | "generateVideo" | "timeline";
  x: number;
  y: number;
  data: Record<string, unknown>;
}

export interface AAOCrewEdge {
  id: string;
  source: string;
  sourcePort: string;
  target: string;
  targetPort: string;
}

export interface AAOCrewFile {
  format: typeof AAOCREW_FORMAT;
  version: typeof AAOCREW_VERSION;
  appVersion: string;
  exportedAt: string;
  workflow: {
    nodes: AAOCrewNode[];
    edges: AAOCrewEdge[];
    groups: unknown[];
    notes: Array<{ id: string; x: number; y: number; text: string; width: number; height: number }>;
    settings: {
      matango: {
        title: string;
        styleLock: string;
        characterName: string;
        characterAliases: string[];
        characterLock: string;
        setLock: string;
        negativePrompt: string;
      };
    };
  };
}

const sceneSchema = z.object({
  scene_number: z.number().optional(),
  duration_seconds: z.number().optional(),
  duration: z.number().optional(),
  dialogue: z.string().optional(),
  visual_direction: z.string().optional(),
  camera_direction: z.string().optional(),
  text_overlay: z.string().optional(),
  image_prompt: z.string().optional(),
  video_prompt: z.string().optional(),
  audio_direction: z.string().optional(),
  negative_prompt: z.string().optional(),
}).passthrough();

const importedAssetSchema = z.object({ url: z.string().min(1).optional() }).passthrough();
const importedNodeSchema = z.object({
  id: z.string(),
  type: z.string(),
  data: z.object({
    asset: importedAssetSchema.optional(),
    duration: z.number().optional(),
    sceneLabel: z.string().optional(),
  }).passthrough().optional(),
}).passthrough();
const importedWorkflowSchema = z.object({
  format: z.literal(AAOCREW_FORMAT).optional(),
  version: z.number().optional(),
  workflow: z.object({
    nodes: z.array(importedNodeSchema),
    edges: z.array(z.record(z.unknown())),
  }).passthrough().optional(),
  nodes: z.array(importedNodeSchema).optional(),
  edges: z.array(z.record(z.unknown())).optional(),
}).passthrough();

export interface AAOCrewReturnSummary {
  nodeCount: number;
  edgeCount: number;
  imageNodes: number;
  videoNodes: number;
  generatedImages: number;
  generatedVideos: number;
  timelineSeconds: number;
}

export function parseMatangoScenes(value: unknown): MatangoScene[] {
  const parsed = z.array(sceneSchema).safeParse(value);
  if (!parsed.success) return [];
  return parsed.data.filter((scene) =>
    [scene.visual_direction, scene.image_prompt, scene.video_prompt].some((text) => text?.trim()),
  );
}

export function nearestAAOCrewDuration(seconds: number): 5 | 6 | 8 | 10 {
  const allowed = [5, 6, 8, 10] as const;
  return allowed.reduce((best, value) =>
    Math.abs(value - seconds) < Math.abs(best - seconds) ? value : best,
  );
}

function joinPrompt(...parts: Array<string | undefined>): string {
  return parts.map((part) => part?.trim()).filter(Boolean).join("\n\n");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function canonicalizeAAOCrewCharacterName(text: string, characterName: string, aliases: string[] = []): string {
  const canonicalName = characterName.trim();
  if (!canonicalName) return text;
  return aliases.reduce((value, alias) => {
    const normalizedAlias = alias.trim();
    if (!normalizedAlias || normalizedAlias.toLowerCase() === canonicalName.toLowerCase()) return value;
    return value.replace(new RegExp(`\\b${escapeRegExp(normalizedAlias)}\\b`, "gi"), canonicalName);
  }, text);
}

function normalizeSceneCharacterNames(scene: MatangoScene, recipe: AAOCrewRecipe): MatangoScene {
  const characterName = recipe.characterName?.trim();
  if (!characterName) return scene;
  const normalized = { ...scene };
  for (const field of ["visual_direction", "image_prompt", "video_prompt", "dialogue", "camera_direction", "text_overlay", "audio_direction", "negative_prompt"] as const) {
    const value = scene[field];
    if (value) normalized[field] = canonicalizeAAOCrewCharacterName(value, characterName, recipe.characterAliases || []);
  }
  return normalized;
}

function sceneImagePrompt(scene: MatangoScene, recipe: AAOCrewRecipe): string {
  return joinPrompt(
    scene.image_prompt || scene.visual_direction || "Create a clear opening frame for this scene.",
    scene.camera_direction && `Camera: ${scene.camera_direction}`,
    recipe.characterName?.trim() && `Main character: ${recipe.characterName.trim()}. Use this name consistently.`,
    recipe.characterLock,
    recipe.setLock,
    recipe.styleLock,
    `Aspect ratio: ${recipe.aspectRatio}.`,
  );
}

function sceneVideoPrompt(scene: MatangoScene, recipe: AAOCrewRecipe): string {
  return joinPrompt(
    scene.video_prompt || scene.visual_direction || "Animate this scene with controlled, natural motion.",
    scene.camera_direction && `Camera movement: ${scene.camera_direction}`,
    scene.text_overlay && `Editor note for later compositing, not generated speech: ${scene.text_overlay}`,
    scene.audio_direction || "Natural ambient sound; no generated speech.",
    recipe.characterName?.trim() && `Main character: ${recipe.characterName.trim()}. Use this name consistently.`,
    recipe.characterLock,
    recipe.setLock,
    recipe.styleLock,
    "Preserve the scene subject and setting. End on a stable frame suitable for continuity.",
    `Aspect ratio: ${recipe.aspectRatio}.`,
  );
}

export function buildAAOCrewWorkflow(recipe: AAOCrewRecipe): AAOCrewFile {
  if (!recipe.title.trim()) throw new Error("Give the workflow a name before saving it.");
  if (!recipe.scenes.length) throw new Error("Choose a script with at least one usable scene.");
  if (recipe.scenes.length > 100) throw new Error("AAOCrew handoffs are limited to 100 scenes.");

  const referenceImage = recipe.referenceImage?.dataUrl ? recipe.referenceImage : null;
  const nodes: AAOCrewNode[] = [];
  const edges: AAOCrewEdge[] = [];
  if (referenceImage) {
    nodes.push(
      { id: "character-reference-input", type: "imageInput", x: -620, y: 40, data: { localDataUrl: referenceImage.dataUrl, name: referenceImage.name || "Character reference" } },
      { id: "references-shared", type: "references", x: -280, y: 40, data: {} },
    );
    edges.push({ id: "character-reference-edge", source: "character-reference-input", sourcePort: "image", target: "references-shared", targetPort: "reference1" });
  }
  const normalizedRecipe: AAOCrewRecipe = {
    ...recipe,
    characterLock: recipe.characterName?.trim()
      ? canonicalizeAAOCrewCharacterName(recipe.characterLock, recipe.characterName, recipe.characterAliases || [])
      : recipe.characterLock,
  };
  const scenes = recipe.scenes.map((scene) => normalizeSceneCharacterNames(scene, normalizedRecipe));
  const videoIds: string[] = [];
  const durations: Record<string, number> = {};
  const voiceNotes: string[] = [];

  scenes.forEach((scene, index) => {
    const number = scene.scene_number || index + 1;
    const column = index % 4;
    const row = Math.floor(index / 4);
    const x = 80 + column * 650;
    const y = 40 + row * 1100;
    const label = `Scene ${number}`;
    const prefix = `scene-${number}`;
    const imagePromptId = `${prefix}-image-prompt`;
    const imageId = `${prefix}-image`;
    const videoPromptId = `${prefix}-video-prompt`;
    const videoId = `${prefix}-video`;
    const negativeId = `${prefix}-negative`;
    const duration = nearestAAOCrewDuration(scene.duration_seconds ?? scene.duration ?? 5);

    nodes.push(
      { id: imagePromptId, type: "prompt", x, y, data: { text: sceneImagePrompt(scene, normalizedRecipe), sceneLabel: label } },
      { id: imageId, type: "generateImage", x: x + 330, y, data: { model: "muse-image", size: recipe.aspectRatio, status: "idle", sceneLabel: label } },
      { id: negativeId, type: "negativePrompt", x, y: y + 270, data: { text: joinPrompt(recipe.negativePrompt, scene.negative_prompt) || "blurry, low quality, distorted anatomy, text, watermark", sceneLabel: label } },
      { id: videoPromptId, type: "prompt", x, y: y + 540, data: { text: sceneVideoPrompt(scene, normalizedRecipe), sceneLabel: label } },
      { id: videoId, type: "generateVideo", x: x + 330, y: y + 540, data: { model: "muse-video", size: recipe.aspectRatio, duration, continuity: videoIds.length > 0, status: "idle", sceneLabel: label } },
    );

    edges.push(
      { id: `${prefix}-edge-image-prompt`, source: imagePromptId, sourcePort: "text", target: imageId, targetPort: "prompt" },
      { id: `${prefix}-edge-image-reference`, source: imageId, sourcePort: "image", target: videoId, targetPort: "reference" },
      { id: `${prefix}-edge-image-negative`, source: negativeId, sourcePort: "text", target: imageId, targetPort: "negative" },
      { id: `${prefix}-edge-video-prompt`, source: videoPromptId, sourcePort: "text", target: videoId, targetPort: "prompt" },
      { id: `${prefix}-edge-video-negative`, source: negativeId, sourcePort: "text", target: videoId, targetPort: "negative" },
    );
    if (referenceImage) {
      edges.push(
        { id: `${prefix}-edge-image-shared-reference`, source: "references-shared", sourcePort: "image", target: imageId, targetPort: "reference" },
        { id: `${prefix}-edge-video-shared-reference`, source: "references-shared", sourcePort: "image", target: videoId, targetPort: "reference" },
      );
    }

    videoIds.push(videoId);
    durations[videoId] = duration;
    if (scene.dialogue?.trim()) voiceNotes.push(`Scene ${number}: ${scene.dialogue.trim()}`);
  });

  nodes.push({
    id: "timeline-main",
    type: "timeline",
    x: 0,
    y: 0,
    data: { clipOrder: videoIds, durations, dockOnly: true },
  });

  return {
    format: AAOCREW_FORMAT,
    version: AAOCREW_VERSION,
    appVersion: AAOCREW_APP_VERSION,
    exportedAt: new Date().toISOString(),
    workflow: {
      nodes,
      edges,
      groups: [],
      notes: voiceNotes.length ? [{
        id: "matango-voice-notes",
        x: -280,
        y: 360,
        text: `Matango voiceover notes\n\n${voiceNotes.join("\n")}`,
        width: 300,
        height: Math.min(520, 120 + voiceNotes.length * 60),
      }] : [],
      settings: {
        matango: {
          title: recipe.title.trim(),
          styleLock: recipe.styleLock,
          characterName: recipe.characterName?.trim() || "",
          characterAliases: (recipe.characterAliases || []).map((alias) => alias.trim()).filter(Boolean),
          characterLock: normalizedRecipe.characterLock,
          setLock: recipe.setLock,
          negativePrompt: recipe.negativePrompt,
        },
      },
    },
  };
}

export function getAAOCrewReferenceImage(file: AAOCrewFile): AAOCrewReferenceImage | null {
  const node = file.workflow.nodes.find((item) => item.id === "character-reference-input" && item.type === "imageInput");
  const dataUrl = node?.data.localDataUrl;
  if (typeof dataUrl !== "string" || !dataUrl) return null;
  return { name: typeof node?.data.name === "string" ? node.data.name : "Character reference", dataUrl };
}

export function aaoCrewFileName(title: string): string {
  const safeTitle = title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) || "aao-workflow";
  return `${safeTitle}.26flow.json`;
}

export function summarizeAAOCrewReturn(input: unknown): AAOCrewReturnSummary {
  const parsed = importedWorkflowSchema.safeParse(input);
  if (!parsed.success) throw new Error("This is not a valid AAOCrew workflow file.");
  const value = parsed.data;
  if (value.format === AAOCREW_FORMAT && value.version !== undefined && value.version > AAOCREW_VERSION) {
    throw new Error("This file uses a newer AAOCrew format. Update AAOCrew and try again.");
  }
  const workflow = value.format === AAOCREW_FORMAT ? value.workflow : value;
  if (!workflow?.nodes || !workflow.edges) throw new Error("The AAOCrew file is missing its nodes or connections.");

  const imageNodes = workflow.nodes.filter((node) => node.type === "generateImage");
  const videoNodes = workflow.nodes.filter((node) => node.type === "generateVideo");
  return {
    nodeCount: workflow.nodes.length,
    edgeCount: workflow.edges.length,
    imageNodes: imageNodes.length,
    videoNodes: videoNodes.length,
    generatedImages: imageNodes.filter((node) => Boolean(node.data?.asset?.url)).length,
    generatedVideos: videoNodes.filter((node) => Boolean(node.data?.asset?.url)).length,
    timelineSeconds: videoNodes.reduce((total, node) => total + (node.data?.duration || 0), 0),
  };
}

export interface ReturnedMedia { nodeId: string; kind: "image" | "video"; label: string; dataUrl: string }

/** Finished media inside a returned file. Clips win over the still pictures they were made from. */
export function returnedMedia(input: unknown): { media: ReturnedMedia[]; notIncluded: number } {
  const value = importedWorkflowSchema.parse(input);
  const nodes = (value.format === AAOCREW_FORMAT ? value.workflow?.nodes : value.nodes) ?? [];
  const made = (type: string) => nodes.filter((node) => node.type === type && node.data?.asset?.url);
  const clips = made("generateVideo");
  const kind = clips.length ? "video" as const : "image" as const;
  const finished = clips.length ? clips : made("generateImage");
  const media = finished.flatMap((node, i) => {
    const dataUrl = node.data!.asset!.url!;
    return dataUrl.startsWith(`data:${kind}/`) ? [{ nodeId: node.id, kind, label: node.data?.sceneLabel || `Scene ${i + 1}`, dataUrl }] : [];
  });
  return { media, notIncluded: finished.length - media.length };
}

const FORMATS: Record<AAOCrewAspectRatio, string> = { "9:16": "VERTICAL_9_16", "16:9": "LANDSCAPE_16_9", "1:1": "SQUARE_1_1", "4:3": "EMBED_4_3", "3:4": "PORTRAIT_4_5" };
export const nativeFormat = (ratio: string) => FORMATS[ratio as AAOCrewAspectRatio] ?? FORMATS["9:16"];

/** The workflow's look, person and place, added to every scene so Matango's own video matches it. */
export function nativeScenes(scenes: Scene[], file: AAOCrewFile): Scene[] {
  const s = file.workflow.settings.matango;
  const name = (text: string) => canonicalizeAAOCrewCharacterName(text, s.characterName || "", s.characterAliases || []);
  const person = [s.characterName && `Main person: ${s.characterName}.`, s.characterLock && name(s.characterLock)].filter(Boolean).join(" ");
  const look = [person, s.setLock && `Setting: ${name(s.setLock)}`, s.styleLock && `Style: ${s.styleLock}`, s.negativePrompt && `Avoid: ${s.negativePrompt}`].filter(Boolean).join("\n");
  return scenes.map((scene) => ({
    ...scene, prompt: joinPrompt(name(scene.prompt).slice(0, 1200), look.slice(0, 780)), dialogue: scene.dialogue && name(scene.dialogue),
  }));
}
