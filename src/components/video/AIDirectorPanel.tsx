import { useState } from "react";
import { Clapperboard, Loader2 } from "lucide-react";
import { useDirector } from "@/hooks/useVideoStudio";
import { formatCredits } from "@/lib/credits";
import { DIRECTOR_CREDITS, type Scene, type VideoEngine } from "@/lib/video-studio";
import { SelectField } from "./fields";

/** Turns the idea or script into a shot list the person can edit before rendering. */
const AIDirectorPanel = ({ brief, engine, onScenes }: { brief: string; engine: VideoEngine; onScenes: (scenes: Scene[]) => void }) => {
  const [seconds, setSeconds] = useState("30");
  const director = useDirector();
  return (
    <div className="rounded-xl border border-border mt-4 p-4">
      <h4 className="text-sm font-semibold flex items-center gap-2"><Clapperboard className="h-4 w-4 text-primary" /> AI Director</h4>
      <p className="text-xs text-muted-foreground mt-1 mb-3">Splits your idea or script into scenes with camera moves, speech and timing. You can edit every scene before you render.</p>
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-40"><SelectField label="Video length" value={seconds} onChange={setSeconds} options={[["10", "10 seconds"], ["15", "15 seconds"], ["30", "30 seconds"], ["45", "45 seconds"], ["60", "60 seconds"]]} /></div>
        <button disabled={brief.trim().length < 3 || director.isPending}
          onClick={() => director.mutate({ idea: brief.slice(0, 6000), seconds: Number(seconds), engine }, { onSuccess: (r) => onScenes(r.scenes) })}
          className="px-4 py-2.5 rounded-lg border border-primary/40 bg-primary/10 text-sm font-semibold hover:bg-primary/20 disabled:opacity-50 flex items-center gap-2">
          {director.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {director.isPending ? "Planning scenes..." : `Create Shot List (${formatCredits(DIRECTOR_CREDITS)})`}
        </button>
      </div>
    </div>
  );
};

export default AIDirectorPanel;
