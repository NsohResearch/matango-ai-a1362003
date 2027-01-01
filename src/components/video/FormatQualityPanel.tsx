import { Lock, Monitor } from "lucide-react";
import { FORMAT_PRESETS, QUALITY_OPTIONS, getAllowedQualities, getPreset, getResolution, type VideoQuality } from "@/lib/video-formats";

const active = "border-primary bg-primary/10 text-foreground ring-1 ring-primary/30";

const FormatQualityPanel = ({ preset, quality, plan, onPresetChange, onQualityChange }: {
  preset: string; quality: VideoQuality; plan: string; onPresetChange: (v: string) => void; onQualityChange: (v: VideoQuality) => void;
}) => {
  const allowed = getAllowedQualities(plan);
  const res = getResolution(getPreset(preset), quality);
  return (
    <div className="space-y-4 p-4 rounded-xl border border-border bg-secondary/30 mt-4">
      <h4 className="text-sm font-semibold flex items-center gap-2"><Monitor className="h-4 w-4 text-primary" /> Format & Quality</h4>
      <div>
        <p className="text-xs font-medium text-muted-foreground mb-2">Shape</p>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {FORMAT_PRESETS.map((f) => (
            <button key={f.id} aria-pressed={f.id === preset} onClick={() => onPresetChange(f.id)}
              className={`p-2 rounded-lg border text-center transition-all ${f.id === preset ? active : "border-border hover:border-primary/40 text-muted-foreground"}`}>
              <div className="text-xs font-semibold">{f.aspect}</div>
              <div className="text-[10px] mt-0.5 truncate">{f.label.split("/")[0].trim()}</div>
            </button>
          ))}
        </div>
        <p className="text-[10px] text-muted-foreground mt-1.5">{getPreset(preset).platforms.join(", ")}</p>
      </div>
      <div>
        <p className="text-xs font-medium text-muted-foreground mb-2">Quality</p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {QUALITY_OPTIONS.map((q) => {
            const open = allowed.includes(q.value);
            return (
              <button key={q.value} aria-pressed={q.value === quality} disabled={!open} onClick={() => onQualityChange(q.value)}
                className={`p-2.5 rounded-lg border text-left transition-all ${q.value === quality ? active : open ? "border-border hover:border-primary/40" : "border-border/50 opacity-50 cursor-not-allowed"}`}>
                <span className="flex items-center justify-between text-sm font-semibold text-foreground">{q.label}{!open && <Lock className="h-3 w-3 text-muted-foreground" />}</span>
                {!open && <span className="text-[10px] text-muted-foreground">Higher plan required</span>}
              </button>
            );
          })}
        </div>
      </div>
      <p className="text-[10px] text-muted-foreground bg-muted px-3 py-1.5 rounded-lg">About {res.w}×{res.h} · {getPreset(preset).aspect}</p>
    </div>
  );
};

export default FormatQualityPanel;
