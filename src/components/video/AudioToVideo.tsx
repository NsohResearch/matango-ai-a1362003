import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Loader2, Music, Upload } from "lucide-react";
import { toast } from "sonner";
import { quote, useStartVideo, useStudioUpload, type VideoRequest } from "@/hooks/useVideoStudio";
import { cutToMp3, decodeAudio, MIN_AUDIO_SECONDS } from "@/lib/audio-clip";
import type { VideoQuality } from "@/lib/video-formats";
import { MAX_AUDIO_SECONDS } from "@/lib/video-studio";
import CreativeControlPanel, { CREATIVE_CONTROL_DEFAULTS } from "./CreativeControlPanel";
import { fieldClass, RenderBar, TextField } from "./fields";
import FormatQualityPanel from "./FormatQualityPanel";
import PictureInput, { pictureExtension, type Picture } from "./PictureInput";

const MAX_MB = 50;
const MODES = [
  { id: "speak", label: "Someone says it", desc: "A person speaks the words on camera in sync. The voice is recreated from your recording." },
  { id: "soundtrack", label: "Use it as the soundtrack", desc: "Your exact recording plays over the pictures. Best for music and voiceovers." },
] as const;

const AudioToVideo = ({ plan, onStarted }: { plan: string; onStarted: () => void }) => {
  const input = useRef<HTMLInputElement>(null);
  const start = useStartVideo();
  const upload = useStudioUpload();
  const [audio, setAudio] = useState<{ name: string; url: string; buffer: AudioBuffer } | null>(null);
  const [from, setFrom] = useState(0);
  const [length, setLength] = useState(0);
  const [mode, setMode] = useState<"speak" | "soundtrack">("speak");
  const [pictures, setPictures] = useState<Picture[]>([]);
  const [prompt, setPrompt] = useState("");
  const [controls, setControls] = useState(CREATIVE_CONTROL_DEFAULTS);
  const [format_preset, setFormat] = useState("VERTICAL_9_16");
  const [quality, setQuality] = useState<VideoQuality>("PREVIEW_LOW");
  useEffect(() => () => { if (audio) URL.revokeObjectURL(audio.url); }, [audio]);

  const load = useMutation({
    mutationFn: async (file: File) => {
      if (!file.type.startsWith("audio/")) throw new Error("Choose an audio file, such as MP3, WAV or M4A.");
      if (file.size > MAX_MB * 1024 * 1024) throw new Error(`Recordings can be up to ${MAX_MB}MB.`);
      const buffer = await decodeAudio(file);
      if (buffer.duration < MIN_AUDIO_SECONDS) throw new Error(`The recording needs to be at least ${MIN_AUDIO_SECONDS} seconds long.`);
      return { name: file.name, url: URL.createObjectURL(file), buffer };
    },
    onSuccess: (a) => { setAudio(a); setFrom(0); setLength(Math.min(MAX_AUDIO_SECONDS, Math.floor(a.buffer.duration))); },
    onError: (e: Error) => toast.error(e.message),
  });

  const request: VideoRequest = {
    job_type: "audio-to-video", source: "idea", engine: "standard", quality, format_preset, audio_mode: mode,
    scenes: [{ prompt: prompt.trim() || (mode === "speak" ? "A person talks to the camera in a bright, natural setting." : "Scenes that match the mood of the recording."), duration: Math.max(1, length) }],
    title: prompt.trim() || audio?.name, style: controls,
  };
  const { credits, seconds } = quote(request, pictures.length > 0);

  const render = useMutation({
    mutationFn: async () => {
      const audio_path = await upload(await cutToMp3(audio!.buffer, from, length), "video-audio", "mp3");
      const image_paths = await Promise.all(pictures.map((p) => upload(p.file, "video-pictures", pictureExtension(p.file))));
      return start.mutateAsync({ ...request, audio_path, image_paths });
    },
    onSuccess: onStarted,
    onError: (e: Error) => { if (!start.isError) toast.error(e.message); },
  });

  const total = audio ? Math.floor(audio.buffer.duration) : 0;
  return (
    <div className="glass-card rounded-xl p-4 sm:p-6 border border-primary/20 space-y-6">
      <div>
        <h3 className="font-display text-lg font-semibold mb-3">1. Add a recording</h3>
        <button type="button" onClick={() => input.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files[0]) load.mutate(e.dataTransfer.files[0]); }}
          className="w-full border-2 border-dashed border-border rounded-xl p-6 text-sm text-muted-foreground hover:border-primary/50 bg-secondary/30 transition-colors">
          {load.isPending ? <Loader2 className="h-7 w-7 mx-auto mb-2 animate-spin" /> : audio ? <Music className="h-7 w-7 mx-auto mb-2 text-primary" /> : <Upload className="h-7 w-7 mx-auto mb-2" />}
          {audio ? <span className="text-foreground font-medium break-all">{audio.name}</span> : "Drop a recording here or click to upload"}
          <span className="block text-xs mt-1">MP3, WAV or M4A up to {MAX_MB}MB</span>
        </button>
        <input ref={input} type="file" accept="audio/*" aria-label="Recording" className="hidden" onChange={(e) => { if (e.target.files?.[0]) load.mutate(e.target.files[0]); e.target.value = ""; }} />
        {audio && (
          <div className="mt-4 grid sm:grid-cols-[1fr_8rem_8rem] gap-3 items-end">
            <audio src={audio.url} controls className="w-full h-10" aria-label="Your recording" />
            <label className="text-sm font-medium">Start (seconds)
              <input type="number" min={0} max={Math.max(0, total - MIN_AUDIO_SECONDS)} value={from} className={`${fieldClass} mt-1 font-normal`}
                onChange={(e) => { const v = Math.min(Math.max(0, Number(e.target.value) || 0), Math.max(0, total - MIN_AUDIO_SECONDS)); setFrom(v); setLength((l) => Math.min(l, total - v)); }} />
            </label>
            <label className="text-sm font-medium">Length (seconds)
              <input type="number" min={MIN_AUDIO_SECONDS} max={Math.min(MAX_AUDIO_SECONDS, total - from)} value={length} className={`${fieldClass} mt-1 font-normal`}
                onChange={(e) => setLength(Math.min(Math.max(0, Number(e.target.value) || 0), MAX_AUDIO_SECONDS, total - from))} />
            </label>
            <p className="text-xs text-muted-foreground sm:col-span-3">Videos use up to {MAX_AUDIO_SECONDS} seconds of a recording and last at least 4 seconds.</p>
          </div>
        )}
      </div>

      <div>
        <h3 className="font-display text-lg font-semibold mb-3">2. How should it be used?</h3>
        <div className="grid sm:grid-cols-2 gap-2">
          {MODES.map((m) => (
            <button key={m.id} aria-pressed={mode === m.id} onClick={() => setMode(m.id)} className={`p-3 rounded-lg border text-left ${mode === m.id ? "border-primary bg-primary/10 ring-1 ring-primary/30" : "border-border hover:border-primary/40"}`}>
              <span className="block text-sm font-semibold">{m.label}</span>
              <span className="text-xs text-muted-foreground">{m.desc}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="font-display text-lg font-semibold mb-3">3. Set the scene</h3>
        <TextField label="What should we see? (optional)" value={prompt} onChange={setPrompt} placeholder={mode === "speak" ? "A friendly roofer on a job site talks to the camera" : "A drone flies over a neighborhood at sunrise as crews finish a new roof"} />
        <p className="text-sm font-medium mt-4 mb-2">Pictures of the person, product or place (optional)</p>
        <PictureInput pictures={pictures} onChange={setPictures} max={3} label="Drop pictures here or click to upload" />
        <FormatQualityPanel preset={format_preset} quality={quality} plan={plan} onPresetChange={setFormat} onQualityChange={setQuality} />
        <CreativeControlPanel controls={controls} onChange={setControls} />
        <RenderBar preview={quality === "PREVIEW_LOW"} pending={render.isPending} disabled={!audio || length < MIN_AUDIO_SECONDS} credits={audio ? credits : 0} detail={audio ? `${seconds} seconds` : undefined} onClick={() => render.mutate()} />
      </div>
    </div>
  );
};

export default AudioToVideo;
