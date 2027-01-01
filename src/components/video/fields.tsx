import { useId, type ReactNode } from "react";
import { Loader2, Zap } from "lucide-react";
import { formatCredits } from "@/lib/credits";

export const fieldClass = "w-full rounded-lg border border-border bg-secondary px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50";

export const SelectField = ({ label, value, onChange, options }: {
  label: string; value: string; onChange: (value: string) => void; options: [value: string, label: string][];
}) => {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium mb-1 block">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={fieldClass}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </div>
  );
};

export const TextField = ({ label, value, onChange, placeholder, rows = 3, maxLength = 2000 }: {
  label: string; value: string; onChange: (value: string) => void; placeholder?: string; rows?: number; maxLength?: number;
}) => {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium mb-1 block">{label}</label>
      <textarea id={id} value={value} rows={rows} maxLength={maxLength} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={`${fieldClass} resize-y`} />
    </div>
  );
};

/** The render button with its exact price next to it. */
export const RenderBar = ({ preview, pending, disabled, onClick, credits, detail, children }: {
  preview: boolean; pending: boolean; disabled: boolean; onClick: () => void; credits: number; detail?: string; children?: ReactNode;
}) => (
  <div className="flex flex-wrap items-center gap-3 mt-5">
    <button onClick={onClick} disabled={pending || disabled}
      className="px-5 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 flex items-center gap-2">
      {pending && <Loader2 className="h-4 w-4 animate-spin" />}
      {preview ? "Generate Preview" : "Render Final"}
    </button>
    <span className="text-xs text-muted-foreground flex items-center gap-1">
      <Zap className="h-3 w-3" /> {formatCredits(credits)}{detail ? ` · ${detail}` : ""}
    </span>
    {children}
  </div>
);
