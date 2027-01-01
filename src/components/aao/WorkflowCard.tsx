import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDownToLine, CheckCircle2, FileInput, Loader2, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import AssetUploadDialog from "@/components/assets/AssetUploadDialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { Tables } from "@/integrations/supabase/types";
import type { Pipeline } from "@/hooks/usePublishing";
import { quote, useStartVideo, useStudioUpload, type VideoRequest } from "@/hooks/useVideoStudio";
import { type AAOCrewFile, getAAOCrewReferenceImage, nativeFormat, nativeScenes } from "@/lib/aaocrew";
import { MAX_SCENES, MAX_TOTAL_SECONDS, scenesFromScript } from "@/lib/video-studio";

type Workflow = Tables<"museflow_workflows">;

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** One workflow and how far its content has come, from preparation to results. */
export default function WorkflowCard({ workflow, script, pipeline: p, canEdit, importing, onLoad, onDownload, onImport, onDelete }: {
  workflow: Workflow; script?: Tables<"video_scripts">; pipeline?: Pipeline; canEdit: boolean; importing: boolean;
  onLoad: () => void; onDownload: () => void; onImport: () => void; onDelete: () => void;
}) {
  const start = useStartVideo();
  const upload = useStudioUpload();
  const [confirming, setConfirming] = useState(false);
  const [preparing, setPreparing] = useState(false);

  const definition = workflow.definition as unknown as AAOCrewFile;
  const reference = getAAOCrewReferenceImage(definition);
  const scenes = script ? nativeScenes(scenesFromScript(script), definition) : [];
  const request: VideoRequest = {
    job_type: "text-to-video", source: "script", title: workflow.title, engine: "standard", quality: "720P", format_preset: nativeFormat(workflow.aspect_ratio),
    scenes, style: {}, script_id: script?.id ?? null, workflow_id: workflow.id,
  };
  const { seconds, credits } = quote(request, !!reference);
  const tooLong = scenes.length > MAX_SCENES || seconds > MAX_TOTAL_SECONDS;

  const make = async () => {
    setPreparing(true);
    try {
      const image_paths = reference ? [await upload(await (await fetch(reference.dataUrl)).blob(), "aaocrew", "jpg")] : [];
      await start.mutateAsync({ ...request, image_paths });
      setConfirming(false);
    } catch (e) {
      if (!start.isError) toast.error(e instanceof Error ? e.message : "The video could not be started.");
    } finally {
      setPreparing(false);
    }
  };

  const making = p?.making ?? 0, assets = p?.assets ?? 0, toReview = p?.to_review ?? 0, approved = p?.approved ?? 0;
  const scheduled = p?.scheduled ?? 0, published = p?.published ?? 0, failed = p?.failed ?? 0;
  const stages = [
    { name: "Content", done: assets > 0, text: making ? `Making ${plural(making, "video")}` : assets ? `${assets} in library` : "Not made yet", to: assets ? `/asset-library?workflow=${workflow.id}` : null },
    { name: "Approval", done: approved > 0 && !toReview, text: toReview ? `${toReview} to review` : approved ? `${approved} approved` : "Waiting", to: toReview ? `/asset-library?workflow=${workflow.id}&status=needs_review` : null },
    { name: "Publishing", done: published > 0, text: [scheduled && `${scheduled} scheduled`, published && `${published} published`, failed && `${failed} failed`].filter(Boolean).join(", ") || (approved ? "Ready to schedule" : "Waiting"), to: scheduled || published || failed ? "/schedule?view=list" : approved ? "/schedule?compose=1" : null },
    { name: "Results", done: published > 0 && (p?.views ?? 0) > 0, text: published ? `${plural(p?.views ?? 0, "view")}, ${plural(p?.likes ?? 0, "like")}, ${plural(p?.comments ?? 0, "comment")}` : "After publishing", to: null },
  ];

  return (
    <li className="space-y-4 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <button type="button" onClick={onLoad} className="text-left font-medium text-primary hover:underline">{workflow.title}</button>
          <p className="text-xs text-muted-foreground">{plural(workflow.scene_count, "scene")} · {workflow.aspect_ratio} · {new Date(workflow.created_at).toLocaleDateString()}</p>
        </div>
        {canEdit && <Button size="icon" variant="ghost" aria-label={`Delete ${workflow.title}`} onClick={onDelete}><Trash2 className="h-4 w-4 text-destructive" /></Button>}
      </div>

      <ol className="grid gap-px overflow-hidden rounded-md border bg-border sm:grid-cols-4">
        {stages.map((s) => (
          <li key={s.name} className="bg-card p-3">
            <p className="flex items-center gap-1.5 text-sm font-medium">{s.done && <CheckCircle2 className="h-4 w-4 text-primary" aria-label="Done" />}{s.name}</p>
            {s.to ? <Link to={s.to} className="text-sm text-primary underline underline-offset-2">{s.text}</Link> : <p className="text-sm text-muted-foreground">{s.text}</p>}
          </li>
        ))}
      </ol>

      {canEdit && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={!scenes.length || tooLong || making > 0} onClick={() => setConfirming(true)}>
            {making ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}{making ? "Making video" : "Make video in Matango"}
          </Button>
          <Button size="sm" variant="outline" onClick={onDownload}><ArrowDownToLine className="mr-2 h-4 w-4" /> Download for 26Flow</Button>
          <Button size="sm" variant="outline" disabled={importing} onClick={onImport}>{importing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileInput className="mr-2 h-4 w-4" />} Import finished file</Button>
          <AssetUploadDialog workflowId={workflow.id} label="Add a video or picture" size="sm" />
        </div>
      )}
      {!canEdit && <Button size="sm" variant="outline" onClick={onDownload}><ArrowDownToLine className="mr-2 h-4 w-4" /> Download for 26Flow</Button>}
      {!script && <p className="text-xs text-muted-foreground">The script behind this workflow was deleted, so Matango cannot make the video itself.</p>}
      {tooLong && <p className="text-xs text-muted-foreground">Matango makes videos of up to {MAX_TOTAL_SECONDS} seconds and {MAX_SCENES} scenes. Shorten the script to make this one here.</p>}

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Make this video for {credits} credits?</AlertDialogTitle>
            <AlertDialogDescription>Matango makes one {seconds}-second video at 720p from the script{reference ? ", using your reference picture" : ""}. It then waits in the Asset Library for your approval. Credits are returned if it fails.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={preparing}>Not now</AlertDialogCancel>
            <AlertDialogAction disabled={preparing} onClick={(e) => { e.preventDefault(); void make(); }}>{preparing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Make video</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}
