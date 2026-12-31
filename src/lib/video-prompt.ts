export interface VideoPromptScene {
  scene_number?: number;
  visual_direction?: string;
  camera_direction?: string;
  dialogue?: string;
}

export interface VideoPromptScript {
  title?: string | null;
  scenes?: unknown;
}

export interface VideoPromptInfluencer {
  name?: string | null;
  personality?: string | null;
}

export function buildScriptToVideoPrompt(script: VideoPromptScript, influencer?: VideoPromptInfluencer | null): string {
  const characterName = influencer?.name?.trim();
  const parts = [
    `Create a coherent scene-by-scene video from this script: ${script.title?.trim() || "Untitled script"}.`,
    characterName ? `Main character: ${characterName}. Use this exact name consistently in every scene; do not invent alternative names for the same person.` : "",
    influencer?.personality?.trim() ? `Character personality: ${influencer.personality.trim()}.` : "",
  ];

  const scenes = Array.isArray(script.scenes) ? script.scenes as VideoPromptScene[] : [];
  scenes.forEach((scene, index) => {
    const details = [
      scene.visual_direction?.trim(),
      scene.camera_direction?.trim() ? `Camera: ${scene.camera_direction.trim()}` : "",
      scene.dialogue?.trim() ? `Dialogue: ${scene.dialogue.trim()}` : "",
    ].filter(Boolean);
    if (details.length) parts.push(`Scene ${scene.scene_number || index + 1}:\n${details.join("\n")}`);
  });

  return parts.filter(Boolean).join("\n\n");
}
