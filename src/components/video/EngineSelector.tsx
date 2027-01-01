import { useState } from "react";
import { Lock } from "lucide-react";
import { isAgencyPlan, type VideoEngine } from "@/lib/video-studio";
import CinematicUpsellModal from "./CinematicUpsellModal";

const ENGINES: { id: VideoEngine; label: string; desc: string }[] = [
  { id: "standard", label: "Standard", desc: "Scenes up to 15 seconds with sound and speech" },
  { id: "cinematic", label: "Cinematic", desc: "Highest quality, scenes up to 8 seconds, double price" },
];

const EngineSelector = ({ value, onChange, plan }: { value: VideoEngine; onChange: (engine: VideoEngine) => void; plan: string }) => {
  const [upsell, setUpsell] = useState(false);
  const agency = isAgencyPlan(plan);
  return (
    <div className="mt-4">
      <p className="text-sm font-medium mb-2">Engine</p>
      <div className="grid sm:grid-cols-2 gap-2">
        {ENGINES.map((e) => {
          const locked = e.id === "cinematic" && !agency;
          return (
            <button key={e.id} aria-pressed={value === e.id} onClick={() => locked ? setUpsell(true) : onChange(e.id)}
              className={`p-3 rounded-lg border text-left transition-all ${value === e.id ? "border-primary bg-primary/10 ring-1 ring-primary/30" : "border-border hover:border-primary/40"}`}>
              <span className="flex items-center justify-between text-sm font-semibold">{e.label}{locked && <Lock className="h-3 w-3 text-muted-foreground" />}</span>
              <span className="text-xs text-muted-foreground">{locked ? "Agency plan" : e.desc}</span>
            </button>
          );
        })}
      </div>
      {value === "cinematic" && <p className="text-xs text-muted-foreground mt-2">Previews use the Standard engine, so the final can look a little different.</p>}
      <CinematicUpsellModal open={upsell} onClose={() => setUpsell(false)} onContinueBalanced={() => onChange("standard")} />
    </div>
  );
};

export default EngineSelector;
