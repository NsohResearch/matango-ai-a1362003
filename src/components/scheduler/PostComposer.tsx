import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, CalendarPlus, Check, Loader2, Send, Type, X } from "lucide-react";
import AssetThumb from "@/components/assets/AssetThumb";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { useAssetLibrary, useCampaignAssets, useCampaigns, useSocialConnections } from "@/hooks/useData";
import { type Post, useSchedulePosts } from "@/hooks/usePublishing";
import { captionFromCampaignPost, channelName, isPublishableFile, MAX_CAPTION, postProblem, scheduleWarnings, seriesTimes, splitHashtags, toLocalInput } from "@/lib/publishing";

interface Draft { key: string; assetId: string | null; caption: string; hashtags: string }

function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 border-t border-border pt-5 first:border-0 first:pt-0" aria-label={title}>
      <div className="flex items-baseline gap-3">
        <span className="font-display text-xl text-primary" aria-hidden>{n}</span>
        <div><h3 className="font-medium">{title}</h3>{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</div>
      </div>
      {children}
    </section>
  );
}

const tomorrowAtTen = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0); return toLocalInput(d); };

/** Choose the content, then where and when it goes, and see exactly what will be posted. */
export default function PostComposer({ assetIds, campaign, posts, onClose }: { assetIds: string[]; campaign: string; posts: Post[]; onClose: () => void }) {
  const { user } = useAuth();
  const { data: library, isLoading } = useAssetLibrary();
  const { data: channels } = useSocialConnections();
  const { data: campaigns } = useCampaigns();
  const [campaignId, setCampaignId] = useState(campaign);
  const { data: campaignPosts } = useCampaignAssets(campaignId || undefined);
  const schedule = useSchedulePosts();
  const [drafts, setDrafts] = useState<Draft[]>(assetIds.map((id) => ({ key: id, assetId: id, caption: "", hashtags: "" })));
  const [channelIds, setChannelIds] = useState<string[] | null>(null);
  const [now, setNow] = useState(false);
  const [when, setWhen] = useState(tomorrowAtTen);
  const [daysApart, setDaysApart] = useState("2");

  const usable = (library ?? []).filter((a) => isPublishableFile(a.url, user?.id ?? ""));
  const approved = usable.filter((a) => a.review_status === "approved");
  const waiting = usable.filter((a) => a.review_status === "needs_review").length;
  const chosen = drafts.flatMap((d) => {
    const asset = approved.find((a) => a.id === d.assetId) ?? null;
    return d.assetId && !asset ? [] : [{ ...d, asset }];
  });
  const connected = (channels ?? []).filter((c) => c.is_valid);
  const selectedIds = channelIds ?? connected.map((c) => c.id);
  const selected = connected.filter((c) => selectedIds.includes(c.id));
  const platforms = [...new Set(selected.map((c) => c.platform))];
  const start = now ? new Date() : new Date(when);
  const validStart = !Number.isNaN(start.getTime()) && (now || start.getTime() > Date.now());
  const times = validStart ? seriesTimes(start, chosen.length, Number(daysApart)) : [];
  const warnings = now ? [] : scheduleWarnings(posts, times, platforms);
  const problems = chosen.map((d) => postProblem({ asset: d.asset, caption: d.caption, hashtags: splitHashtags(d.hashtags), when: start }, platforms));
  const blocker = !chosen.length ? "Choose what to publish." : !selected.length ? "Choose at least one channel." : problems.find(Boolean) ?? (!validStart ? "Choose a date and time in the future." : null);

  const toggle = (id: string) => setDrafts((d) => d.some((x) => x.assetId === id) ? d.filter((x) => x.assetId !== id) : d.length >= 30 ? d : [...d, { key: id, assetId: id, caption: "", hashtags: "" }]);
  const edit = (key: string, values: Partial<Draft>) => setDrafts((d) => d.map((x) => x.key === key ? { ...x, ...values } : x));

  const submit = () => schedule.mutate({
    items: chosen.map((d, i) => ({ asset_id: d.assetId, caption: d.caption.trim(), hashtags: splitHashtags(d.hashtags), scheduled_for: times[i].toISOString() })),
    channelIds: selected.map((c) => c.id), campaignId: campaignId || null, now,
  }, { onSuccess: onClose });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[94vh] max-w-3xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b border-border p-5 pr-12">
          <DialogTitle>Schedule posts</DialogTitle>
          <DialogDescription>Choose approved content, then where and when it is published.</DialogDescription>
        </DialogHeader>
        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          <Step n={1} title="What are you publishing?" hint="Choose one or more approved videos or pictures.">
            {isLoading ? <Loader2 className="h-5 w-5 animate-spin text-primary" /> : approved.length ? (
              <div className="grid max-h-64 grid-cols-3 gap-3 overflow-y-auto sm:grid-cols-5">
                {approved.map((a) => {
                  const on = drafts.some((d) => d.assetId === a.id);
                  return (
                    <button key={a.id} type="button" aria-pressed={on} onClick={() => toggle(a.id)} className={`relative rounded-lg border-2 p-1 text-left ${on ? "border-primary" : "border-transparent hover:border-border"}`}>
                      <AssetThumb asset={a} className="aspect-square w-full" />
                      <span className="mt-1 line-clamp-2 block text-xs">{a.prompt || "Untitled"}</span>
                      {on && <span className="absolute right-2 top-2 rounded-full bg-primary p-1 text-primary-foreground"><Check className="h-3 w-3" aria-hidden /></span>}
                    </button>
                  );
                })}
              </div>
            ) : <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">No approved content yet. Approve a finished video or picture in the Asset Library first.</p>}
            <div className="flex flex-wrap items-center gap-2">
              {(waiting > 0 || !approved.length) && <Button asChild size="sm" variant="outline"><Link to="/asset-library?status=needs_review">{waiting ? `Review ${waiting} waiting` : "Open Asset Library"}</Link></Button>}
              <Button size="sm" variant="ghost" onClick={() => setDrafts((d) => [...d, { key: crypto.randomUUID(), assetId: null, caption: "", hashtags: "" }])}><Type className="mr-2 h-4 w-4" /> Add a text-only post</Button>
            </div>
          </Step>

          <Step n={2} title="What should it say?">
            {campaigns?.length ? (
              <div className="space-y-1.5 sm:max-w-xs">
                <Label htmlFor="post-campaign">Campaign <span className="font-normal text-muted-foreground">optional</span></Label>
                <Select value={campaignId || "none"} onValueChange={(v) => setCampaignId(v === "none" ? "" : v)}>
                  <SelectTrigger id="post-campaign"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="none">No campaign</SelectItem>{campaigns.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            ) : null}
            {!chosen.length && <p className="text-sm text-muted-foreground">Your chosen content appears here so you can write its caption.</p>}
            {chosen.map((d, i) => (
              <div key={d.key} className="flex gap-3 rounded-lg border border-border p-3">
                <AssetThumb asset={d.asset} className="h-20 w-20" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium">{d.asset?.prompt || "Text-only post"}</p>
                    <Button size="icon" variant="ghost" className="h-7 w-7" aria-label={`Remove post ${i + 1}`} onClick={() => setDrafts((all) => all.filter((x) => x.key !== d.key))}><X className="h-4 w-4" /></Button>
                  </div>
                  {!!campaignPosts?.length && (
                    <Select value="" onValueChange={(id) => edit(d.key, { caption: captionFromCampaignPost(campaignPosts.find((p) => p.id === id)?.content ?? "").slice(0, MAX_CAPTION) })}>
                      <SelectTrigger aria-label={`Use campaign text for post ${i + 1}`} className="h-8 text-xs"><SelectValue placeholder="Use text from this campaign" /></SelectTrigger>
                      <SelectContent className="max-w-[80vw] sm:max-w-lg">
                        {campaignPosts.map((p) => <SelectItem key={p.id} value={p.id}><span className="line-clamp-1">{p.platform}: {captionFromCampaignPost(p.content ?? "").slice(0, 90)}</span></SelectItem>)}
                      </SelectContent>
                    </Select>
                  )}
                  <Textarea aria-label={`Caption for post ${i + 1}`} rows={3} maxLength={MAX_CAPTION} value={d.caption} onChange={(e) => edit(d.key, { caption: e.target.value })} placeholder="Write a caption" />
                  <Input aria-label={`Hashtags for post ${i + 1}`} value={d.hashtags} onChange={(e) => edit(d.key, { hashtags: e.target.value })} placeholder="#roofing #stormready" />
                </div>
              </div>
            ))}
          </Step>

          <Step n={3} title="Where does it go?">
            {connected.length ? (
              <div className="flex flex-wrap gap-2">
                {connected.map((c) => {
                  const on = selectedIds.includes(c.id);
                  return (
                    <button key={c.id} type="button" aria-pressed={on} onClick={() => setChannelIds(on ? selectedIds.filter((x) => x !== c.id) : [...selectedIds, c.id])}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${on ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}>
                      {on && <Check className="h-4 w-4" aria-hidden />}{channelName(c.platform)} · {c.platform_username}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-border p-4">
                <p className="text-sm text-muted-foreground">No channel is connected yet.</p>
                <Button asChild size="sm"><Link to="/social-connections">Connect a channel</Link></Button>
              </div>
            )}
          </Step>

          <Step n={4} title="When?">
            <div className="flex flex-wrap gap-2" role="group" aria-label="When to publish">
              <Button size="sm" variant={now ? "outline" : "default"} aria-pressed={!now} onClick={() => setNow(false)}>Pick a time</Button>
              <Button size="sm" variant={now ? "default" : "outline"} aria-pressed={now} disabled={chosen.length > 1} onClick={() => setNow(true)}>Publish now</Button>
            </div>
            {!now && (
              <div className="flex flex-wrap gap-4">
                <div className="space-y-1.5"><Label htmlFor="post-when">{chosen.length > 1 ? "First post" : "Date and time"}</Label><Input id="post-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></div>
                {chosen.length > 1 && <div className="space-y-1.5"><Label htmlFor="post-gap">Days between posts</Label><Input id="post-gap" type="number" min={1} max={30} className="w-32" value={daysApart} onChange={(e) => setDaysApart(e.target.value)} /></div>}
              </div>
            )}
          </Step>

          {chosen.length > 0 && validStart && (
            <Step n={5} title="Check before you schedule">
              <ul className="space-y-2">
                {chosen.map((d, i) => (
                  <li key={d.key} className="flex items-center gap-3 rounded-lg bg-secondary/60 p-3">
                    <AssetThumb asset={d.asset} className="h-12 w-12" />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-sm">{d.caption || <span className="text-muted-foreground">No caption</span>}</p>
                      <p className="text-xs text-muted-foreground">{now ? "Now" : times[i].toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })} · {platforms.map(channelName).join(", ") || "No channel"}</p>
                      {problems[i] && <p className="text-xs text-destructive">{problems[i]}</p>}
                    </div>
                  </li>
                ))}
              </ul>
              {warnings.map((w) => <p key={w} className="flex gap-2 text-sm text-muted-foreground"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden /> {w}</p>)}
            </Step>
          )}
        </div>
        <DialogFooter className="items-center gap-3 border-t border-border p-4 sm:justify-between">
          <p className="text-sm text-muted-foreground" aria-live="polite">{blocker ?? "Posts go out within five minutes of their time."}</p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button disabled={!!blocker || schedule.isPending} onClick={submit}>
              {schedule.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : now ? <Send className="mr-2 h-4 w-4" /> : <CalendarPlus className="mr-2 h-4 w-4" />}
              {now ? "Publish now" : chosen.length > 1 ? `Schedule ${chosen.length} posts` : "Schedule post"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
