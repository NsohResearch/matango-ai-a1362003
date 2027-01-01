import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarPlus, Check, CheckCircle2, Clock3, MessageSquareWarning } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { type Asset, useCanPublish, useReviewAsset } from "@/hooks/usePublishing";
import { isPublishableFile, type ReviewStatus } from "@/lib/publishing";
import { assetFileUrl } from "./AssetThumb";
import AssetVideoPreview from "./AssetVideoPreview";

const STATES = {
  needs_review: { label: "Needs review", icon: Clock3, variant: "outline" },
  approved: { label: "Approved", icon: CheckCircle2, variant: "default" },
  changes_requested: { label: "Changes requested", icon: MessageSquareWarning, variant: "destructive" },
} as const;

export function ReviewBadge({ status }: { status: string }) {
  const s = STATES[status as ReviewStatus] ?? STATES.needs_review;
  return <Badge variant={s.variant} className="gap-1 whitespace-nowrap"><s.icon className="h-3 w-3" aria-hidden /> {s.label}</Badge>;
}

/** Shows one piece of content in full and records the decision about it. */
export default function AssetReview({ asset, workflowTitle, onClose }: { asset: Asset; workflowTitle?: string; onClose: () => void }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const canPublish = useCanPublish();
  const review = useReviewAsset();
  const [note, setNote] = useState(asset.review_note ?? "");
  const src = assetFileUrl(asset);
  const publishable = isPublishableFile(asset.url, user?.id ?? "");
  const approved = asset.review_status === "approved";

  const decide = async (status: ReviewStatus, schedule = false) => {
    try {
      if (asset.review_status !== status || note !== (asset.review_note ?? "")) await review.mutateAsync({ id: asset.id, status, note: status === "approved" ? "" : note });
    } catch { return; }
    if (schedule) navigate(`/schedule?assets=${asset.id}`);
    else {
      toast.success(status === "approved" ? "Approved. It can now be scheduled." : "Changes requested. Anything scheduled with it was cancelled.");
      onClose();
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pr-6"><DialogTitle>{asset.prompt || "Untitled"}</DialogTitle><ReviewBadge status={asset.review_status} /></div>
          <DialogDescription>{workflowTitle ? `Made with AAOCrew: ${workflowTitle}` : "Only approved content can be scheduled."}</DialogDescription>
        </DialogHeader>
        {src && (asset.type === "video"
          ? <AssetVideoPreview src={src} title={asset.prompt || "Untitled video"} className="h-[46vh] w-full rounded-lg" />
          : <img src={src} alt={asset.prompt || "Picture to review"} className="max-h-[46vh] w-full rounded-lg bg-muted object-contain" />)}
        {!publishable && <p className="text-sm text-muted-foreground">This is a link to another site, so it cannot be published from here. Upload the file to schedule it.</p>}
        {canPublish ? (
          <>
            <div className="space-y-2">
              <Label htmlFor="review-note">What should change? <span className="font-normal text-muted-foreground">Needed only when you ask for changes</span></Label>
              <Textarea id="review-note" rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            <DialogFooter className="gap-2 sm:space-x-0">
              <Button variant="outline" disabled={review.isPending || !note.trim()} onClick={() => void decide("changes_requested")}><MessageSquareWarning className="mr-2 h-4 w-4" /> Request changes</Button>
              {!approved && <Button variant={publishable ? "outline" : "default"} disabled={review.isPending} onClick={() => void decide("approved")}><Check className="mr-2 h-4 w-4" /> Approve</Button>}
              {publishable && <Button disabled={review.isPending} onClick={() => void decide("approved", true)}><CalendarPlus className="mr-2 h-4 w-4" /> {approved ? "Schedule" : "Approve and schedule"}</Button>}
            </DialogFooter>
          </>
        ) : <p className="text-sm text-muted-foreground">You have view-only access. Ask your administrator to approve content.</p>}
      </DialogContent>
    </Dialog>
  );
}
