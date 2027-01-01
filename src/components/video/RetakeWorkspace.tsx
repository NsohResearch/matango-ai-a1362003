import { useRef, useState } from "react";
import { Film, Layers, Loader2, Play, RotateCcw, Sparkles, Zap } from "lucide-react";
import { isRendering, savedRequest, useRetakeVideo, videoUrl, type VideoJob } from "@/hooks/useVideoStudio";
import AssetVideoPreview from "@/components/assets/AssetVideoPreview";
import { formatCredits } from "@/lib/credits";
import { priceVideo, versionsOf, type Keep, type VideoQuality } from "@/lib/video-studio";
import { TextField } from "./fields";

const KEEP: [keyof Keep, string][] = [["style", "Style"], ["lighting", "Lighting"], ["character", "People and clothing"]];

const Editor = ({ job, jobs, onSelect }: { job: VideoJob; jobs: VideoJob[]; onSelect: (id: string) => void }) => {
  const video = useRef<HTMLVideoElement>(null);
  const stopAt = useRef<number | null>(null);
  const retake = useRetakeVideo();
  const request = savedRequest(job);
  const lengths = request.clip_seconds ?? [];
  const [clip, setClip] = useState(0);
  const [range, setRange] = useState<[number, number]>([0, lengths[0] ?? 0]);
  const [prompt, setPrompt] = useState("");
  const [keep, setKeep] = useState<Keep>({ style: true, lighting: true, character: true });
  const [before, setBefore] = useState(false);

  const versions = versionsOf(jobs, job.id);
  const parent = jobs.find((j) => j.id === job.retake_parent_id);
  const seconds = lengths[clip] ?? 0;
  const offset = lengths.slice(0, clip).reduce((a, b) => a + b, 0);
  const whole = lengths.reduce((a, b) => a + b, 0) || 1;
  const quality = (request.quality ?? "720P") as VideoQuality;
  const credits = priceVideo({ mode: "retake", engine: "standard", quality, seconds });
  const blocked = quality === "4K" ? "4K videos are too large to edit. Retake the 1080p version instead."
    : seconds > 15 ? "Retake works on videos of up to 15 seconds per scene."
    : lengths.length > 1 && request.engine === "cinematic" && !job.is_preview ? "Retake is not available for Cinematic videos made of several scenes." : null;

  const playPart = () => {
    const v = video.current;
    if (!v) return;
    v.currentTime = offset + range[0];
    stopAt.current = offset + range[1];
    void v.play();
  };
  const src = videoUrl(before && parent ? parent : job)!;

  return (
    <div className="grid lg:grid-cols-12 gap-4">
      <div className="lg:col-span-7 glass-card rounded-xl p-4 border border-border">
        {parent && videoUrl(parent) && (
          <div className="flex gap-1 mb-3">
            {[true, false].map((b) => <button key={String(b)} aria-pressed={before === b} onClick={() => setBefore(b)} className={`px-3 py-1 rounded-lg text-xs font-medium ${before === b ? "bg-primary/10 text-primary" : "text-muted-foreground"}`}>{b ? "Before" : "After"}</button>)}
          </div>
        )}
        <video ref={video} key={src} src={src} controls playsInline aria-label="Video to edit" className="w-full max-h-[60vh] rounded-lg bg-black"
          onTimeUpdate={(e) => { if (stopAt.current !== null && e.currentTarget.currentTime >= stopAt.current) { e.currentTarget.pause(); stopAt.current = null; } }} />

        <h4 className="text-sm font-semibold mt-5 mb-2 flex items-center gap-2"><Layers className="h-4 w-4 text-primary" /> Part to change</h4>
        <div className="flex gap-1 h-12" role="group" aria-label="Scenes">
          {lengths.map((n, i) => (
            <button key={i} aria-pressed={clip === i} aria-label={`Scene ${i + 1}, ${n} seconds`} style={{ width: `${n / whole * 100}%` }}
              onClick={() => { setClip(i); setRange([0, n]); }}
              className={`relative rounded-md border overflow-hidden text-xs font-medium ${clip === i ? "border-primary" : "border-border bg-secondary text-muted-foreground"}`}>
              {clip === i && <span className="absolute inset-y-0 bg-primary/25" style={{ left: `${range[0] / n * 100}%`, width: `${(range[1] - range[0]) / n * 100}%` }} />}
              <span className="relative">{n}s</span>
            </button>
          ))}
        </div>
        <div className="grid sm:grid-cols-[1fr_1fr_auto] gap-4 mt-3 items-end">
          <label className="text-xs text-muted-foreground">From second {range[0]}
            <input type="range" min={0} max={seconds} step={0.5} value={range[0]} onChange={(e) => setRange([Math.min(Number(e.target.value), range[1] - 0.5), range[1]])} className="w-full accent-primary" />
          </label>
          <label className="text-xs text-muted-foreground">To second {range[1]}
            <input type="range" min={0} max={seconds} step={0.5} value={range[1]} onChange={(e) => setRange([range[0], Math.max(Number(e.target.value), range[0] + 0.5)])} className="w-full accent-primary" />
          </label>
          <button onClick={playPart} className="px-3 py-2 rounded-lg border border-border text-xs font-medium flex items-center gap-1.5 hover:border-primary/40"><Play className="h-3.5 w-3.5" /> Play this part</button>
        </div>
      </div>

      <div className="lg:col-span-5 space-y-4">
        <div className="glass-card rounded-xl p-4 border border-border space-y-4">
          <h4 className="text-sm font-semibold flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /> Your change</h4>
          <TextField label="What should change?" value={prompt} onChange={setPrompt} placeholder="Make the sky a dramatic sunset" />
          <fieldset>
            <legend className="text-sm font-medium mb-2">Keep the same</legend>
            {KEEP.map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-sm py-1"><input type="checkbox" checked={keep[key]} onChange={(e) => setKeep({ ...keep, [key]: e.target.checked })} className="accent-primary" /> {label}</label>
            ))}
          </fieldset>
          {blocked ? <p className="text-xs text-destructive">{blocked}</p> : <p className="text-xs text-muted-foreground flex items-center gap-1"><Zap className="h-3 w-3" /> {formatCredits(credits)} · makes a new version, the original stays</p>}
          <button disabled={!prompt.trim() || !!blocked || retake.isPending}
            onClick={() => retake.mutate({ job_id: job.id, clip_index: clip, start: range[0], end: range[1], prompt: prompt.trim(), keep }, { onSuccess: () => setPrompt("") })}
            className="w-full px-5 py-3 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 flex items-center justify-center gap-2">
            {retake.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />} Generate Retake
          </button>
        </div>
        <div className="glass-card rounded-xl p-4 border border-border">
          <h4 className="text-sm font-semibold mb-2">Versions</h4>
          <ol className="space-y-1">
            {versions.map((v, i) => (
              <li key={v.id}>
                <button disabled={v.status !== "completed"} aria-current={v.id === job.id} onClick={() => onSelect(v.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between gap-3 ${v.id === job.id ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground enabled:hover:bg-secondary"}`}>
                  <span className="truncate">Version {i + 1}: {i === 0 ? "Original" : v.title}</span>
                  {isRendering(v) ? <span className="text-xs shrink-0 flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" /> {v.progress ?? 0}%</span> : v.status === "failed" && <span className="text-xs text-destructive shrink-0">Failed, refunded</span>}
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
};

const RetakeWorkspace = ({ jobs, selected, onSelect }: { jobs: VideoJob[]; selected: string | null; onSelect: (id: string | null) => void }) => {
  const editable = jobs.filter((j) => j.status === "completed" && j.output_url && savedRequest(j).clip_seconds);
  const job = editable.find((j) => j.id === selected);
  if (job) {
    return (
      <>
        <button onClick={() => onSelect(null)} className="text-sm text-muted-foreground hover:text-foreground mb-3">← Choose a different video</button>
        <Editor key={job.id} job={job} jobs={jobs} onSelect={onSelect} />
      </>
    );
  }
  return (
    <div className="glass-card rounded-xl p-4 sm:p-6 border border-primary/20">
      <h3 className="font-display text-lg font-semibold mb-4">Choose a video to edit</h3>
      {editable.length === 0 ? (
        <div className="text-center py-12">
          <Film className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">You have no finished videos yet. Make one first, then come back to change parts of it.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {editable.map((j) => (
            <div key={j.id} className="rounded-xl border border-border overflow-hidden">
              <AssetVideoPreview src={videoUrl(j)!} title={j.title ?? "Video"} className="aspect-video" />
              <div className="p-3 flex items-center justify-between gap-2">
                <span className="text-sm truncate">{j.title}</span>
                <button aria-label={`Edit ${j.title}`} onClick={() => onSelect(j.id)} className="shrink-0 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90">Edit</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default RetakeWorkspace;
