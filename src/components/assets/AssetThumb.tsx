import { FileText, Film, Image as ImageIcon } from "lucide-react";
import { getPublicUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";

export interface ThumbAsset { type: string; url: string | null; prompt?: string | null }

export const assetFileUrl = (a: ThumbAsset) =>
  !a.url ? null : /^(https?:|data:|\/)/.test(a.url) ? a.url : getPublicUrl(a.type === "video" ? "videos" : "content", a.url);

/** A still picture of an asset; videos show their first frame. */
export default function AssetThumb({ asset, className }: { asset?: ThumbAsset | null; className?: string }) {
  const src = asset && assetFileUrl(asset);
  const Icon = !asset ? FileText : asset.type === "video" ? Film : ImageIcon;
  return (
    <span className={cn("relative flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground", className)}>
      <Icon className="h-1/3 max-h-6 w-1/3 max-w-6" aria-hidden />
      {src && (asset.type === "video"
        ? <video src={`${src}#t=0.1`} preload="metadata" muted playsInline tabIndex={-1} aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        : <img src={src} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />)}
    </span>
  );
}
