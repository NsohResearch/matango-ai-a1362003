import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useInfluencers } from "@/hooks/useData";
import { quote, useStartVideo, useStudioUpload, type VideoJob, type VideoRequest } from "@/hooks/useVideoStudio";
import { estimateCredits, formatCredits } from "@/lib/credits";
import { MAX_FINAL_RENDERS, type VideoQuality } from "@/lib/video-formats";
import type { VideoEngine } from "@/lib/video-studio";
import CreativeControlPanel, { CREATIVE_CONTROL_DEFAULTS } from "./CreativeControlPanel";
import EngineSelector from "./EngineSelector";
import { RenderBar, SelectField, TextField } from "./fields";
import FormatQualityPanel from "./FormatQualityPanel";
import PictureInput, { pictureExtension, type Picture } from "./PictureInput";
import VideoCard from "./VideoCard";

const MAX_PICTURES = 3;
const MOTIONS: Record<string, string> = {
  subtle: "Gentle, natural movement.", vlog: "Relaxed vlog-style movement, as if filmed on a phone.",
  cinematic: "Slow, cinematic movement.", dramatic: "Bold, dramatic movement.",
};
const SAMPLES = [
  { label: "Golden hour roof", prompt: "A roofer standing on a new shingle roof at golden hour, photorealistic, warm light" },
  { label: "Sunset butterfly", prompt: "A golden butterfly landing on autumn leaves at sunset, cinematic lighting, photorealistic" },
  { label: "Cat detective", prompt: "An adorable orange cat detective with a magnifying glass, cartoon style, warm tones" },
  { label: "City walk", prompt: "A woman walking a golden retriever on a city street, candid photography, warm afternoon light" },
];

const ImageToVideo = ({ plan, jobs, influencerId, onRetake }: { plan: string; jobs: VideoJob[]; influencerId: string; onRetake: (job: VideoJob) => void }) => {
  const { user } = useAuth();
  const { data: influencers } = useInfluencers();
  const start = useStartVideo();
  const upload = useStudioUpload();
  const uploaded = useRef(new Map<string, string>());
  const [pictures, setPictures] = useState<Picture[]>([]);
  const [project, setProject] = useState<string | null>(null);
  const [imagePrompt, setImagePrompt] = useState("");
  const [action, setAction] = useState("");
  const [line, setLine] = useState("");
  const [lipSync, setLipSync] = useState(false);
  const [seconds, setSeconds] = useState("8");
  const [motion, setMotion] = useState("subtle");
  const [influencer_id, setInfluencer] = useState(influencerId);
  const [controls, setControls] = useState(CREATIVE_CONTROL_DEFAULTS);
  const [format_preset, setFormat] = useState("VERTICAL_9_16");
  const [quality, setQuality] = useState<VideoQuality>("PREVIEW_LOW");
  const [engine, setEngine] = useState<VideoEngine>("standard");

  // New pictures are a new project, with its own three final renders.
  const choose = (next: Picture[]) => { setPictures(next); setProject(null); };

  const generate = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("generate-image", { body: { prompt: imagePrompt } });
      if (error || !data?.image_url) throw new Error(data?.error || "The picture could not be made. Try another description.");
      return (await fetch(data.image_url)).blob();
    },
    onSuccess: (file) => choose([...pictures, { file, url: URL.createObjectURL(file) }].slice(-MAX_PICTURES)),
    onError: (e: Error) => toast.error(e.message),
  });

  const request: VideoRequest = {
    job_type: "image-to-video", source: "idea", engine, quality, format_preset,
    scenes: [{ prompt: [action.trim(), MOTIONS[motion]].filter(Boolean).join(" "), duration: Number(seconds), ...(lipSync && { dialogue: line.trim() }) }],
    title: action.trim() || "Picture brought to life",
    style: controls, influencer_id: influencer_id || null, project_id: project, lip_sync: lipSync,
  };
  const influencer = influencers?.find((i) => i.id === influencer_id);
  const addsPicture = !!user && !!influencer?.avatar_url?.startsWith(`${user.id}/`) && pictures.length === 2;
  const { credits, seconds: total } = quote(request, pictures.length > 1 || addsPicture);

  const render = useMutation({
    mutationFn: async () => {
      const image_paths: string[] = [];
      for (const p of pictures) {
        const path = uploaded.current.get(p.url) ?? await upload(p.file, "video-pictures", pictureExtension(p.file));
        uploaded.current.set(p.url, path);
        image_paths.push(path);
      }
      return start.mutateAsync({ ...request, image_paths });
    },
    onSuccess: (r) => setProject((p) => p ?? r.id),
    onError: (e: Error) => { if (!start.isError) toast.error(e.message); },
  });

  const mine = project ? jobs.filter((j) => j.id === project || j.project_id === project) : [];
  const finals = mine.filter((j) => !j.is_preview && j.status !== "failed").length;
  const preview = quality === "PREVIEW_LOW";

  return (
    <div className="glass-card rounded-xl p-4 sm:p-6 border border-primary/20">
      <h3 className="font-display text-lg font-semibold mb-1">1. Choose a picture</h3>
      <p className="text-sm text-muted-foreground mb-4">One picture becomes the opening frame. With two or three, the people and products in them appear together in a new scene.</p>
      <PictureInput pictures={pictures} onChange={choose} max={MAX_PICTURES} label="Drop a picture here or click to upload" />

      {pictures.length < MAX_PICTURES && (
        <div className="mt-4">
          <TextField label="Or describe a picture to create" value={imagePrompt} onChange={setImagePrompt} rows={2} />
          <div className="flex flex-wrap gap-2 mt-2">
            <button onClick={() => generate.mutate()} disabled={!imagePrompt.trim() || generate.isPending}
              className="px-4 py-2 rounded-lg border border-primary/40 bg-primary/10 text-sm font-semibold hover:bg-primary/20 disabled:opacity-50 flex items-center gap-2">
              {generate.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Create Picture
            </button>
            {!pictures.length && SAMPLES.map((s) => <button key={s.label} onClick={() => setImagePrompt(s.prompt)} className="px-3 py-2 rounded-lg text-xs text-muted-foreground border border-border hover:border-primary/40">{s.label}</button>)}
          </div>
        </div>
      )}

      <h3 className="font-display text-lg font-semibold mt-8 mb-3">2. Bring it to life</h3>
      <TextField label="What should happen? (optional)" value={action} onChange={setAction} rows={2} placeholder="She smiles, turns to the house and points at the roof" />
      <div className="grid sm:grid-cols-3 gap-4 mt-4">
        <SelectField label="Length" value={seconds} onChange={setSeconds} options={["4", "6", "8", "10", "15"].filter((n) => engine !== "cinematic" || Number(n) <= 8).map((n) => [n, `${n} seconds`])} />
        <SelectField label="Motion" value={motion} onChange={setMotion} options={[["subtle", "Subtle"], ["vlog", "Vlog"], ["cinematic", "Cinematic"], ["dramatic", "Dramatic"]]} />
        <SelectField label="Influencer" value={influencer_id} onChange={setInfluencer} options={[["", "None"], ...(influencers ?? []).map((i): [string, string] => [i.id, i.name])]} />
      </div>
      <label className="flex items-center gap-2 text-sm mt-4 w-fit">
        <input type="checkbox" checked={lipSync} onChange={(e) => setLipSync(e.target.checked)} className="rounded border-border accent-primary" />
        Make the person speak (+{formatCredits(estimateCredits("lip-sync"))})
      </label>
      {lipSync && <div className="mt-3"><TextField label="What should they say?" value={line} onChange={setLine} rows={2} maxLength={400} placeholder="Your roof is in good hands." /></div>}

      <FormatQualityPanel preset={format_preset} quality={quality} plan={plan} onPresetChange={setFormat} onQualityChange={setQuality} />
      <EngineSelector value={engine} onChange={(e) => { setEngine(e); if (e === "cinematic" && Number(seconds) > 8) setSeconds("8"); }} plan={plan} />
      <CreativeControlPanel controls={controls} onChange={setControls} />

      <RenderBar preview={preview} pending={render.isPending} credits={credits} detail={`${total} seconds`} onClick={() => render.mutate()}
        disabled={!pictures.length || (lipSync && !line.trim()) || (!preview && finals >= MAX_FINAL_RENDERS)}>
        {!preview && <span className={`text-xs ${finals >= MAX_FINAL_RENDERS ? "text-destructive" : "text-muted-foreground"}`}>Final renders of this picture: {finals} of {MAX_FINAL_RENDERS}</span>}
      </RenderBar>

      {mine.length > 0 && (
        <section className="mt-8">
          <h3 className="font-display text-lg font-semibold mb-3">Videos from this picture</h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{mine.map((j) => <VideoCard key={j.id} job={j} onRetake={onRetake} />)}</div>
        </section>
      )}
    </div>
  );
};

export default ImageToVideo;
