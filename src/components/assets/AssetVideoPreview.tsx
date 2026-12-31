import { useEffect, useState } from "react";
import { Film } from "lucide-react";
import { cn } from "@/lib/utils";

type AssetVideoPreviewProps = {
  src: string;
  title: string;
  className?: string;
};

export default function AssetVideoPreview({ src, title, className }: AssetVideoPreviewProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <div className={cn("relative overflow-hidden bg-black", className)}>
      {failed ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-muted p-3 text-center">
          <Film className="h-6 w-6 text-muted-foreground" />
          <p className="text-xs text-muted-foreground">This video link cannot be played here.</p>
          <a
            href={src}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-medium text-primary underline underline-offset-2"
          >
            Open original video
          </a>
        </div>
      ) : (
        <video
          src={src}
          controls
          playsInline
          preload="metadata"
          aria-label={`Video preview: ${title}`}
          className="h-full w-full object-contain"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}
