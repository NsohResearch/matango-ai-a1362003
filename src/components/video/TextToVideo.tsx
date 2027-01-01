import { useState } from "react";
import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useInfluencers, useVideoScripts } from "@/hooks/useData";
import { quote, useStartVideo, type VideoRequest } from "@/hooks/useVideoStudio";
import type { VideoQuality } from "@/lib/video-formats";
import { isAgencyPlan, MAX_TOTAL_SECONDS, scenesFromScript, type Scene, type VideoEngine } from "@/lib/video-studio";
import AIDirectorPanel from "./AIDirectorPanel";
import CreativeControlPanel, { CREATIVE_CONTROL_DEFAULTS } from "./CreativeControlPanel";
import EngineSelector from "./EngineSelector";
import { RenderBar, SelectField, TextField } from "./fields";
import FormatQualityPanel from "./FormatQualityPanel";
import StoryboardBuilder, { newScene, type BoardScene } from "./StoryboardBuilder";

type Source = "idea" | "script" | "storyboard";
const TABS: [Source, string][] = [["idea", "Your Idea"], ["script", "From a Script"], ["storyboard", "Storyboard"]];

const TextToVideo = ({ plan, initialIdea, scriptId, influencerId, onStarted }: {
  plan: string; initialIdea: string; scriptId: string; influencerId: string; onStarted: () => void;
}) => {
  const { user } = useAuth();
  const { data: scripts } = useVideoScripts();
  const { data: influencers } = useInfluencers();
  const start = useStartVideo();
  const [source, setSource] = useState<Source>(scriptId ? "script" : "idea");
  const [idea, setIdea] = useState(initialIdea);
  const [seconds, setSeconds] = useState("8");
  const [script_id, setScript] = useState(scriptId);
  const [influencer_id, setInfluencer] = useState(influencerId);
  const [board, setBoard] = useState<BoardScene[]>([newScene()]);
  const [directed, setDirected] = useState(false);
  const [look, setLook] = useState({ background: "auto", music_mood: "auto", captions: false });
  const [controls, setControls] = useState(CREATIVE_CONTROL_DEFAULTS);
  const [format_preset, setFormat] = useState("VERTICAL_9_16");
  const [quality, setQuality] = useState<VideoQuality>("PREVIEW_LOW");
  const [engine, setEngine] = useState<VideoEngine>("standard");

  const agency = isAgencyPlan(plan);
  const script = scripts?.find((s) => s.id === script_id);
  const influencer = influencers?.find((i) => i.id === influencer_id);
  const hasPicture = !!user && !!influencer?.avatar_url?.startsWith(`${user.id}/`);
  const longest = engine === "cinematic" ? 8 : 15;

  const scriptScenes = script ? scenesFromScript(script) : [];
  const scenes: Scene[] = source === "idea" ? [{ prompt: idea.trim(), duration: Number(seconds) }]
    : source === "script" ? scriptScenes
    : board.map(({ id: _id, ...s }) => ({ ...s, prompt: s.prompt.trim(), duration: Math.min(s.duration, longest) }));
  const request: VideoRequest = {
    job_type: "text-to-video", source: source === "storyboard" && directed ? "director" : source,
    title: source === "script" ? script?.title ?? undefined : undefined,
    engine, quality, format_preset, scenes, style: { ...look, ...controls },
    influencer_id: influencer_id || null, script_id: script_id && source !== "idea" ? script_id : null,
  };
  const ready = scenes.length > 0 && scenes.every((s) => s.prompt);
  const { clips, seconds: total, credits } = quote(request, hasPicture);
  const tooLong = total > MAX_TOTAL_SECONDS;

  const brief = source === "script" && script
    ? [script.title, ...scriptScenes.map((s) => [s.prompt, s.camera, s.dialogue && `Spoken: ${s.dialogue}`].filter(Boolean).join(". "))].join("\n")
    : idea;

  return (
    <div className="glass-card rounded-xl p-4 sm:p-6 border border-primary/20">
      <div className="flex flex-wrap gap-1 mb-5 p-1 bg-secondary rounded-lg w-fit" role="tablist" aria-label="Start from">
        {TABS.map(([id, label]) => {
          const locked = id === "storyboard" && !agency;
          return (
            <button key={id} role="tab" aria-selected={source === id} disabled={locked} onClick={() => setSource(id)}
              className={`px-4 py-2 rounded-md text-sm font-medium flex items-center gap-1.5 disabled:opacity-60 ${source === id ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
              {label}{locked && <><Lock className="h-3 w-3" /> <span className="text-xs">Agency</span></>}
            </button>
          );
        })}
      </div>

      {source === "idea" && (
        <div className="space-y-4">
          <TextField label="Describe your video" value={idea} onChange={setIdea} rows={4} placeholder="A friendly roofer climbs down a ladder at golden hour, smiles at the camera and gives a thumbs up" />
          <div className="sm:w-48"><SelectField label="Length" value={seconds} onChange={setSeconds} options={["4", "6", "8", "10", "15"].filter((n) => Number(n) <= longest).map((n) => [n, `${n} seconds`])} /></div>
        </div>
      )}
      {source === "script" && (
        scripts?.length === 0 ? (
          <p className="text-sm text-muted-foreground">You have no scripts yet. <Link to="/video-scripts" className="text-primary underline underline-offset-2">Write one first</Link>.</p>
        ) : (
          <>
            <SelectField label="Script" value={script_id} onChange={setScript} options={[["", "Select a script"], ...(scripts ?? []).map((s): [string, string] => [s.id, `${s.title || "Untitled"}${s.duration ? ` (${s.duration}s)` : ""}`])]} />
            {script && <p className="text-xs text-muted-foreground mt-1.5">{scriptScenes.length} scenes, filmed as {clips.length} {clips.length === 1 ? "clip" : "clips joined into one video"}.</p>}
          </>
        )
      )}
      {source === "storyboard" && <StoryboardBuilder scenes={board} onChange={setBoard} longest={longest} />}
      {source !== "storyboard" && agency && (
        <AIDirectorPanel brief={brief} engine={engine} onScenes={(s) => { setBoard(s.map(newScene)); setDirected(true); setSource("storyboard"); }} />
      )}

      <div className="grid sm:grid-cols-3 gap-4 mt-5">
        <div>
          <SelectField label="Influencer" value={influencer_id} onChange={setInfluencer} options={[["", "No influencer"], ...(influencers ?? []).map((i): [string, string] => [i.id, i.name])]} />
          {influencer && !hasPicture && <p className="text-xs text-muted-foreground mt-1.5">{influencer.name} has no picture, so the face may change between scenes. <Link to="/influencer-studio" className="text-primary underline underline-offset-2">Add a picture</Link></p>}
        </div>
        <SelectField label="Setting" value={look.background} onChange={(background) => setLook({ ...look, background })} options={[["auto", "As described"], ["studio", "Studio"], ["abstract", "Abstract"], ["lifestyle", "Lifestyle"], ["product-demo", "Product Demo"]]} />
        <SelectField label="Music" value={look.music_mood} onChange={(music_mood) => setLook({ ...look, music_mood })} options={[["auto", "Automatic"], ["minimal", "Minimal"], ["cinematic", "Cinematic"], ["upbeat", "Upbeat"], ["professional", "Professional"]]} />
      </div>
      <label className="flex items-center gap-2 text-sm mt-4 w-fit">
        <input type="checkbox" checked={look.captions} onChange={(e) => setLook({ ...look, captions: e.target.checked })} className="rounded border-border accent-primary" />
        Show captions in the video
      </label>

      <FormatQualityPanel preset={format_preset} quality={quality} plan={plan} onPresetChange={setFormat} onQualityChange={setQuality} />
      <EngineSelector value={engine} onChange={(e) => { setEngine(e); if (e === "cinematic" && Number(seconds) > 8) setSeconds("8"); }} plan={plan} />
      <CreativeControlPanel controls={controls} onChange={setControls} />

      <RenderBar preview={quality === "PREVIEW_LOW"} pending={start.isPending} disabled={!ready || tooLong} credits={ready ? credits : 0}
        detail={ready ? `${total} seconds${clips.length > 1 ? `, ${clips.length} clips` : ""}` : undefined} onClick={() => start.mutate(request, { onSuccess: onStarted })}>
        {tooLong && <p role="alert" className="text-xs text-destructive">Videos can be up to {MAX_TOTAL_SECONDS} seconds. Shorten or remove a scene.</p>}
      </RenderBar>
    </div>
  );
};

export default TextToVideo;
