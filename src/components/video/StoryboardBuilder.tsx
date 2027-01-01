import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { MAX_SCENES, type Scene, type Transition } from "@/lib/video-studio";
import { fieldClass, SelectField, TextField } from "./fields";

export type BoardScene = Scene & { id: string };
export const newScene = (scene?: Scene): BoardScene => ({ prompt: "", duration: 5, transition: "cut", ...scene, id: crypto.randomUUID() });

const iconButton = "p-1.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30";

const StoryboardBuilder = ({ scenes, onChange, longest }: { scenes: BoardScene[]; onChange: (scenes: BoardScene[]) => void; longest: number }) => {
  const update = (id: string, change: Partial<Scene>) => onChange(scenes.map((s) => s.id === id ? { ...s, ...change } : s));
  const move = (from: number, to: number) => {
    const next = [...scenes];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  };
  const lengths = [3, 4, 5, 6, 8, 10, 12, 15].filter((n) => n <= longest);

  return (
    <div className="space-y-3">
      {scenes.map((scene, i) => (
        <section key={scene.id} aria-label={`Scene ${i + 1}`} className="p-4 rounded-lg bg-secondary/30 border border-border space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold">Scene {i + 1}</h4>
            <div className="flex">
              <button aria-label={`Move scene ${i + 1} up`} disabled={i === 0} onClick={() => move(i, i - 1)} className={iconButton}><ArrowUp className="h-4 w-4" /></button>
              <button aria-label={`Move scene ${i + 1} down`} disabled={i === scenes.length - 1} onClick={() => move(i, i + 1)} className={iconButton}><ArrowDown className="h-4 w-4" /></button>
              <button aria-label={`Delete scene ${i + 1}`} disabled={scenes.length === 1} onClick={() => onChange(scenes.filter((s) => s.id !== scene.id))} className={iconButton}><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
          <TextField label="What we see" value={scene.prompt} rows={2} onChange={(prompt) => update(scene.id, { prompt })} placeholder="A roofer kneels on a sunlit roof and inspects a cracked shingle" />
          <TextField label="What is said (optional)" value={scene.dialogue ?? ""} rows={1} maxLength={1500} onChange={(dialogue) => update(scene.id, { dialogue })} />
          <div className="grid sm:grid-cols-3 gap-3">
            <label className="text-sm font-medium block">Camera (optional)
              <input value={scene.camera ?? ""} maxLength={500} onChange={(e) => update(scene.id, { camera: e.target.value })} placeholder="Slow push in" className={`${fieldClass} mt-1 font-normal`} />
            </label>
            <SelectField label="Length" value={String(lengths.includes(scene.duration) ? scene.duration : lengths.find((n) => n >= scene.duration) ?? lengths[lengths.length - 1])}
              onChange={(v) => update(scene.id, { duration: Number(v) })} options={lengths.map((n) => [String(n), `${n} seconds`])} />
            {i < scenes.length - 1 && (
              <SelectField label="Into the next scene" value={scene.transition ?? "cut"} onChange={(v) => update(scene.id, { transition: v as Transition })} options={[["cut", "Cut"], ["fade", "Fade through black"]]} />
            )}
          </div>
        </section>
      ))}
      <button disabled={scenes.length >= MAX_SCENES} onClick={() => onChange([...scenes, newScene()])}
        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-dashed border-border text-sm text-muted-foreground hover:text-foreground hover:border-primary/40 disabled:opacity-50 transition-colors">
        <Plus className="h-4 w-4" /> Add Scene
      </button>
    </div>
  );
};

export default StoryboardBuilder;
