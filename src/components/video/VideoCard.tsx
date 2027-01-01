import { Clock, Download, Film, Loader2, Scissors, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import AssetVideoPreview from "@/components/assets/AssetVideoPreview";
import { useDeleteVideoJob } from "@/hooks/useData";
import { isRendering, quote, savedRequest, useStartVideo, videoUrl, type SavedRequest, type VideoJob } from "@/hooks/useVideoStudio";
import { formatCredits } from "@/lib/credits";
import { getDownloadUrl } from "@/lib/storage";

const TYPES: Record<string, string> = { "text-to-video": "Text to Video", "image-to-video": "Image to Video", "audio-to-video": "Audio to Video", retake: "Retake" };
const action = "px-2.5 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted flex items-center gap-1.5 disabled:opacity-50";

const VideoCard = ({ job, onRetake }: { job: VideoJob; onRetake?: (job: VideoJob) => void }) => {
  const remove = useDeleteVideoJob();
  const start = useStartVideo();
  const url = videoUrl(job);
  const request = savedRequest(job);
  const rendering = isRendering(job);
  const title = job.title || TYPES[job.job_type] || "Video";

  // A liked preview can be rendered at 720p with the same settings.
  const canFinish = job.status === "completed" && job.is_preview && job.job_type !== "retake" && !!request.scenes;
  const finalRequest = canFinish ? { ...(request as SavedRequest), quality: "720P" as const, project_id: job.project_id ?? job.id } : null;
  const finalPrice = finalRequest && quote(finalRequest, finalRequest.with_pictures).credits;

  const download = async () => {
    const link = await getDownloadUrl("videos", job.output_url!, `${title.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 60)}.mp4`);
    if (link) window.location.assign(link); else toast.error("The download could not be started.");
  };

  return (
    <article aria-label={title} className="rounded-xl border border-border bg-card overflow-hidden flex flex-col">
      {url ? <AssetVideoPreview src={url} title={title} className="aspect-video" /> : (
        <div className="aspect-video bg-muted flex flex-col items-center justify-center gap-2 px-6 text-center">
          {rendering ? <Loader2 className="h-7 w-7 animate-spin text-primary" /> : <Film className="h-7 w-7 text-muted-foreground" />}
          {rendering && (
            <>
              <div role="progressbar" aria-label="Video progress" aria-valuenow={job.progress ?? 0} aria-valuemin={0} aria-valuemax={100} className="h-1.5 w-full max-w-48 bg-background rounded-full overflow-hidden">
                <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${Math.max(3, job.progress ?? 0)}%` }} />
              </div>
              <p className="text-xs text-muted-foreground">You can leave this page. It keeps going.</p>
            </>
          )}
          {job.status === "failed" && <p className="text-xs text-destructive">{job.error || "This video could not be made."}</p>}
        </div>
      )}
      <div className="p-4 flex flex-col gap-2 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-medium line-clamp-2">{title}</h3>
          <span className={`shrink-0 text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full ${job.status === "completed" ? "bg-primary/20 text-primary" : job.status === "failed" ? "bg-destructive/20 text-destructive" : "bg-muted text-muted-foreground"}`}>
            {job.status === "completed" ? job.is_preview ? "Preview" : "Ready" : rendering ? "Rendering" : "Failed"}
          </span>
        </div>
        <p className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-2">
          <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {new Date(job.created_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
          <span>{TYPES[job.job_type] ?? "Video"}</span>
          {request.aspect_ratio && <span>{request.aspect_ratio}</span>}
        </p>
        {!rendering && (
          <div className="flex flex-wrap gap-1 mt-auto -ml-2.5">
            {finalRequest && (
              <button className={`${action} text-primary`} disabled={start.isPending} onClick={() => start.mutate(finalRequest)}>
                <Sparkles className="h-3.5 w-3.5" /> Render Final ({formatCredits(finalPrice!)})
              </button>
            )}
            {url && onRetake && <button className={action} onClick={() => onRetake(job)}><Scissors className="h-3.5 w-3.5" /> Retake</button>}
            {url && <button className={action} onClick={download}><Download className="h-3.5 w-3.5" /> Download</button>}
            <button className={`${action} hover:text-destructive`} aria-label={`Delete ${title}`} onClick={() => confirm("Delete this video from your list?") && remove.mutate(job.id)}><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        )}
      </div>
    </article>
  );
};

export default VideoCard;
