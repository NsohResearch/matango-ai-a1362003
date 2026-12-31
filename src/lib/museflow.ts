import { z } from "zod";

export const MUSEFLOW_FORMAT = "26flow-workflow";
export const MUSEFLOW_VERSION = 1;
export const MUSEFLOW_APP_VERSION = "0.5.2";
export const MUSEFLOW_INSTALL_URL = "https://github.com/bynne2602/museflow#install";
export const MUSE_AI_URL = "https://muse.ai";

export const museFlowAspectRatios = ["9:16", "16:9", "1:1", "4:3", "3:4"] as const;
export type MuseFlowAspectRatio = (typeof museFlowAspectRatios)[number];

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

export interface MuseFlowReferenceImage {
  name: string;
  dataUrl: string;
}

export interface MuseFlowRecipe {
  title: string;
  aspectRatio: MuseFlowAspectRatio;
  styleLock: string;
  characterName?: string;
  characterAliases?: string[];
  characterLock: string;
  setLock: string;
  negativePrompt: string;
  referenceImage?: MuseFlowReferenceImage | null;
  scenes: MatangoScene[];
}

export interface MuseFlowNode {
  id: string;
  type: "prompt" | "negativePrompt" | "imageInput" | "references" | "generateImage" | "generateVideo" | "timeline";
  x: number;
  y: number;
  data: Record<string, unknown>;
}

export interface MuseFlowEdge {
  id: string;
  source: string;
  sourcePort: string;
  target: string;
  targetPort: string;
}

export interface MuseFlowFile {
  format: typeof MUSEFLOW_FORMAT;
  version: typeof MUSEFLOW_VERSION;
  appVersion: string;
  exportedAt: string;
  workflow: {
    nodes: MuseFlowNode[];
    edges: MuseFlowEdge[];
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
  format: z.literal(MUSEFLOW_FORMAT).optional(),
  version: z.number().optional(),
  workflow: z.object({
    nodes: z.array(importedNodeSchema),
    edges: z.array(z.record(z.unknown())),
  }).passthrough().optional(),
  nodes: z.array(importedNodeSchema).optional(),
  edges: z.array(z.record(z.unknown())).optional(),
}).passthrough();

export interface MuseFlowReturnSummary {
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

export function nearestMuseFlowDuration(seconds: number): 5 | 6 | 8 | 10 {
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

export function canonicalizeMuseFlowCharacterName(text: string, characterName: string, aliases: string[] = []): string {
  const canonicalName = characterName.trim();
  if (!canonicalName) return text;
  return aliases.reduce((value, alias) => {
    const normalizedAlias = alias.trim();
    if (!normalizedAlias || normalizedAlias.toLowerCase() === canonicalName.toLowerCase()) return value;
    return value.replace(new RegExp(`\\b${escapeRegExp(normalizedAlias)}\\b`, "gi"), canonicalName);
  }, text);
}

function normalizeSceneCharacterNames(scene: MatangoScene, recipe: MuseFlowRecipe): MatangoScene {
  const characterName = recipe.characterName?.trim();
  if (!characterName) return scene;
  const normalized = { ...scene };
  for (const field of ["visual_direction", "image_prompt", "video_prompt", "dialogue", "camera_direction", "text_overlay", "audio_direction", "negative_prompt"] as const) {
    const value = scene[field];
    if (value) normalized[field] = canonicalizeMuseFlowCharacterName(value, characterName, recipe.characterAliases || []);
  }
  return normalized;
}

function sceneImagePrompt(scene: MatangoScene, recipe: MuseFlowRecipe): string {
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

function sceneVideoPrompt(scene: MatangoScene, recipe: MuseFlowRecipe): string {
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

export function buildMuseFlowWorkflow(recipe: MuseFlowRecipe): MuseFlowFile {
  if (!recipe.title.trim()) throw new Error("Give the workflow a name before saving it.");
  if (!recipe.scenes.length) throw new Error("Choose a script with at least one usable scene.");
  if (recipe.scenes.length > 100) throw new Error("MuseFlow handoffs are limited to 100 scenes.");

  const referenceImage = recipe.referenceImage?.dataUrl ? recipe.referenceImage : null;
  const nodes: MuseFlowNode[] = [];
  const edges: MuseFlowEdge[] = [];
  if (referenceImage) {
    nodes.push(
      { id: "character-reference-input", type: "imageInput", x: -620, y: 40, data: { localDataUrl: referenceImage.dataUrl, name: referenceImage.name || "Character reference" } },
      { id: "references-shared", type: "references", x: -280, y: 40, data: {} },
    );
    edges.push({ id: "character-reference-edge", source: "character-reference-input", sourcePort: "image", target: "references-shared", targetPort: "reference1" });
  }
  const normalizedRecipe: MuseFlowRecipe = {
    ...recipe,
    characterLock: recipe.characterName?.trim()
      ? canonicalizeMuseFlowCharacterName(recipe.characterLock, recipe.characterName, recipe.characterAliases || [])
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
    const duration = nearestMuseFlowDuration(scene.duration_seconds ?? scene.duration ?? 5);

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
    format: MUSEFLOW_FORMAT,
    version: MUSEFLOW_VERSION,
    appVersion: MUSEFLOW_APP_VERSION,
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

export function getMuseFlowReferenceImage(file: MuseFlowFile): MuseFlowReferenceImage | null {
  const node = file.workflow.nodes.find((item) => item.id === "character-reference-input" && item.type === "imageInput");
  const dataUrl = node?.data.localDataUrl;
  if (typeof dataUrl !== "string" || !dataUrl) return null;
  return { name: typeof node?.data.name === "string" ? node.data.name : "Character reference", dataUrl };
}

export function museFlowFileName(title: string): string {
  const safeTitle = title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) || "aao-workflow";
  return `${safeTitle}.26flow.json`;
}

export function summarizeMuseFlowReturn(input: unknown): MuseFlowReturnSummary {
  const parsed = importedWorkflowSchema.safeParse(input);
  if (!parsed.success) throw new Error("This is not a valid MuseFlow workflow file.");
  const value = parsed.data;
  if (value.format === MUSEFLOW_FORMAT && value.version !== undefined && value.version > MUSEFLOW_VERSION) {
    throw new Error("This file uses a newer MuseFlow format. Update MuseFlow and try again.");
  }
  const workflow = value.format === MUSEFLOW_FORMAT ? value.workflow : value;
  if (!workflow?.nodes || !workflow.edges) throw new Error("The MuseFlow file is missing its nodes or connections.");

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
