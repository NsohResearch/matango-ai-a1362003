import { useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, RotateCcw, Trash2 } from "lucide-react";
import AssetThumb, { assetFileUrl } from "@/components/assets/AssetThumb";
import AssetVideoPreview from "@/components/assets/AssetVideoPreview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type Post, useCanPublish, useChangePost } from "@/hooks/usePublishing";
import { channelName, toLocalInput } from "@/lib/publishing";

const LABELS: Record<string, string> = {
  scheduled: "Scheduled", publishing: "Publishing", processing: "Preparing", published: "Published", partial: "Partly published", failed: "Not published", cancelled: "Cancelled",
};
export function PostStatus({ status }: { status: string }) {
  return <Badge variant={status === "published" ? "default" : status === "failed" || status === "partial" ? "destructive" : status === "cancelled" ? "outline" : "secondary"}>{LABELS[status] ?? status}</Badge>;
}

/** The whole post, what happened on each channel, and what can still be changed. */
export default function PostDetails({ post, onClose }: { post: Post; onClose: () => void }) {
  const canPublish = useCanPublish();
  const change = useChangePost();
  const [when, setWhen] = useState(toLocalInput(new Date(post.scheduled_for)));
  const moved = new Date(when);
  const waiting = post.channels.every((c) => c.status === "scheduled");
  const reached = post.channels.some((c) => ["publishing", "processing", "published"].includes(c.status));
  const src = post.asset && assetFileUrl(post.asset);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pr-6"><DialogTitle>{post.asset?.prompt || "Text-only post"}</DialogTitle><PostStatus status={post.status} /></div>
          <DialogDescription>{new Date(post.scheduled_for).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" })}</DialogDescription>
        </DialogHeader>
        {post.asset?.type === "video" && src ? <AssetVideoPreview src={src} title={post.asset.prompt || "Scheduled video"} className="h-64 w-full rounded-lg" />
          : post.asset ? <AssetThumb asset={post.asset} className="h-64 w-full" /> : null}
        <p className="whitespace-pre-wrap text-sm">{post.content || <span className="text-muted-foreground">No caption</span>}</p>
        {!!post.hashtags?.length && <p className="text-sm text-primary">{post.hashtags.map((h) => `#${h.replace(/^#/, "")}`).join(" ")}</p>}

        <ul className="divide-y divide-border rounded-lg border border-border">
          {post.channels.map((c) => {
            const m = (c.metrics ?? {}) as Record<string, number>;
            const numbers = (["views", "likes", "comments", "shares"] as const).filter((k) => typeof m[k] === "number").map((k) => `${m[k].toLocaleString()} ${k}`);
            return (
              <li key={c.id} className="space-y-1 p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{channelName(c.platform)}</span>
                  <span className="flex items-center gap-2"><PostStatus status={c.status} />{c.permalink && <a href={c.permalink} target="_blank" rel="noreferrer" aria-label={`Open on ${channelName(c.platform)}`} className="text-primary"><ExternalLink className="h-4 w-4" /></a>}</span>
                </div>
                {c.error_message && <p className="text-destructive">{c.error_message}</p>}
                {c.status === "published" && <p className="text-muted-foreground">{numbers.join(" · ") || "Results arrive within a few hours."}</p>}
              </li>
            );
          })}
        </ul>
        {post.status === "failed" && /connect/i.test(post.error_message ?? "") && <Button asChild variant="outline" size="sm" className="w-fit"><Link to="/social-connections">Open channels</Link></Button>}

        {canPublish && waiting && (
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1.5"><Label htmlFor="move-post">Move to</Label><Input id="move-post" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></div>
            <Button variant="outline" disabled={change.isPending || !(moved.getTime() > Date.now()) || when === toLocalInput(new Date(post.scheduled_for))} onClick={() => change.mutate({ id: post.id, action: "reschedule", when: moved })}>Save new time</Button>
          </div>
        )}
        {canPublish && (
          <DialogFooter className="gap-2 sm:space-x-0">
            {!reached && <Button variant="ghost" className="text-destructive" disabled={change.isPending} onClick={() => change.mutate({ id: post.id, action: "remove" }, { onSuccess: onClose })}><Trash2 className="mr-2 h-4 w-4" /> Remove</Button>}
            {post.channels.some((c) => c.status === "scheduled") && <Button variant="outline" disabled={change.isPending} onClick={() => change.mutate({ id: post.id, action: "cancel" })}>Cancel post</Button>}
            {post.channels.some((c) => c.status === "failed") && <Button disabled={change.isPending} onClick={() => change.mutate({ id: post.id, action: "retry" })}><RotateCcw className="mr-2 h-4 w-4" /> Try again</Button>}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
