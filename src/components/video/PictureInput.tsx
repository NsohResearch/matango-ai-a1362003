import { useRef } from "react";
import { ImagePlus, X } from "lucide-react";
import { toast } from "sonner";

export interface Picture { file: Blob; url: string }
const MAX_MB = 10;
const EXTENSIONS: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
export const pictureExtension = (file: Blob) => EXTENSIONS[file.type] ?? "png";

const PictureInput = ({ pictures, onChange, max, label }: { pictures: Picture[]; onChange: (pictures: Picture[]) => void; max: number; label: string }) => {
  const input = useRef<HTMLInputElement>(null);
  const add = (files: FileList | null) => {
    const good = Array.from(files ?? []).filter((f) => {
      if (!EXTENSIONS[f.type]) { toast.error(`${f.name} must be a PNG, JPG or WebP picture`); return false; }
      if (f.size > MAX_MB * 1024 * 1024) { toast.error(`${f.name} is larger than ${MAX_MB}MB`); return false; }
      return true;
    });
    const room = max - pictures.length;
    if (good.length > room) toast.warning(`You can add up to ${max} ${max === 1 ? "picture" : "pictures"}`);
    onChange([...pictures, ...good.slice(0, room).map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  };
  return (
    <div className="flex flex-wrap gap-3">
      {pictures.map((p, i) => (
        <div key={p.url} className="relative w-28 h-28 rounded-xl overflow-hidden border border-border">
          <img src={p.url} alt={`Picture ${i + 1}`} className="w-full h-full object-cover" />
          <button aria-label={`Remove picture ${i + 1}`} onClick={() => onChange(pictures.filter((x) => x !== p))} className="absolute top-1 right-1 p-1 rounded-full bg-background/90 text-foreground hover:text-destructive"><X className="h-3.5 w-3.5" /></button>
        </div>
      ))}
      {pictures.length < max && (
        <button type="button" onClick={() => input.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }}
          className={`border-2 border-dashed border-border rounded-xl text-center text-sm text-muted-foreground hover:border-primary/50 bg-secondary/30 transition-colors ${pictures.length ? "w-28 h-28 p-2 text-xs" : "w-full p-8"}`}>
          <ImagePlus className="h-7 w-7 mx-auto mb-2" />
          {pictures.length ? "Add another" : <>{label}<span className="block text-xs mt-1">PNG, JPG or WebP up to {MAX_MB}MB{max > 1 ? `, up to ${max}` : ""}</span></>}
        </button>
      )}
      <input ref={input} type="file" aria-label={label} accept={Object.keys(EXTENSIONS).join(",")} multiple={max > 1} className="hidden" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
    </div>
  );
};

export default PictureInput;
