import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { addMonths, addWeeks, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isToday, startOfMonth, startOfWeek } from "date-fns";
import { Calendar, ChevronLeft, ChevronRight, Loader2, Plus } from "lucide-react";
import AssetThumb from "@/components/assets/AssetThumb";
import DashboardLayout from "@/components/DashboardLayout";
import PostComposer from "@/components/scheduler/PostComposer";
import PostDetails, { PostStatus } from "@/components/scheduler/PostDetails";
import { Button } from "@/components/ui/button";
import WorkflowNav from "@/components/WorkflowNav";
import { useAssetLibrary } from "@/hooks/useData";
import { type Post, useCanPublish, usePosts } from "@/hooks/usePublishing";
import { channelName } from "@/lib/publishing";

const VIEWS = ["month", "week", "list"] as const;
const titleOf = (p: Post) => p.content || p.asset?.prompt || "No caption";

const SchedulerPage = () => {
  const [params, setParams] = useSearchParams();
  const { data: posts, isLoading, isError, refetch } = usePosts();
  const { data: assets, isSuccess: libraryLoaded } = useAssetLibrary();
  const canPublish = useCanPublish();
  const [day, setDay] = useState(new Date());
  const view = VIEWS.find((v) => v === params.get("view")) ?? "month";
  const assetIds = params.get("assets")?.split(",").filter(Boolean) ?? [];
  const composing = canPublish && libraryLoaded && (params.has("compose") || assetIds.length > 0);
  const open = posts?.find((p) => p.id === params.get("post"));
  const waiting = assets?.filter((a) => a.review_status === "needs_review").length ?? 0;

  const setParam = (values: Record<string, string | null>) => setParams((previous) => {
    const next = new URLSearchParams(previous);
    for (const [key, value] of Object.entries(values)) value ? next.set(key, value) : next.delete(key);
    return next;
  }, { replace: true });
  const show = (p: Post) => setParam({ post: p.id });

  const range = view === "week" ? { start: startOfWeek(day), end: endOfWeek(day) } : { start: startOfMonth(day), end: endOfMonth(day) };
  const inRange = (posts ?? []).filter((p) => { const d = new Date(p.scheduled_for); return d >= range.start && d <= range.end; }).reverse();
  const listed = view === "list" ? posts ?? [] : inRange;
  const step = (n: number) => setDay((d) => view === "week" ? addWeeks(d, n) : addMonths(d, n));

  return (
    <DashboardLayout>
      <div className="max-w-6xl p-4 sm:p-6 lg:p-8">
        <WorkflowNav />
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 font-display text-3xl font-bold"><Calendar className="h-8 w-8 text-primary" /> Scheduler</h1>
            <p className="mt-1 text-muted-foreground">Publish approved content to your connected channels.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex overflow-hidden rounded-lg border border-border" role="group" aria-label="View">
              {VIEWS.map((v) => (
                <button key={v} aria-pressed={view === v} onClick={() => setParam({ view: v === "month" ? null : v })}
                  className={`px-3 py-2 text-xs font-medium capitalize ${view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>{v}</button>
              ))}
            </div>
            {canPublish && <Button onClick={() => setParam({ compose: "1" })}><Plus className="mr-2 h-4 w-4" /> Schedule posts</Button>}
          </div>
        </div>

        {waiting > 0 && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-accent/50 bg-accent/10 px-4 py-3">
            <p className="text-sm">{waiting === 1 ? "1 finished item is" : `${waiting} finished items are`} waiting for your approval before scheduling.</p>
            <Button asChild size="sm" variant="outline"><Link to="/asset-library?status=needs_review">Review now</Link></Button>
          </div>
        )}

        {view !== "list" && (
          <div className="mb-4 flex items-center justify-between">
            <Button size="icon" variant="secondary" aria-label={`Previous ${view}`} onClick={() => step(-1)}><ChevronLeft className="h-4 w-4" /></Button>
            <h2 className="font-display text-xl font-semibold">{view === "week" ? `${format(range.start, "MMM d")} – ${format(range.end, "MMM d, yyyy")}` : format(day, "MMMM yyyy")}</h2>
            <Button size="icon" variant="secondary" aria-label={`Next ${view}`} onClick={() => step(1)}><ChevronRight className="h-4 w-4" /></Button>
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" aria-label="Loading posts" /></div>
        ) : isError ? (
          <div className="glass-card rounded-xl p-12 text-center"><p className="mb-4 text-sm text-muted-foreground">Your posts could not be loaded.</p><Button variant="outline" onClick={() => void refetch()}>Try again</Button></div>
        ) : view === "month" ? (
          <div className="glass-card overflow-x-auto rounded-xl">
            <div className="min-w-[640px]">
              <div className="grid grid-cols-7 border-b border-border">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="p-3 text-center text-xs font-medium text-muted-foreground">{d}</div>)}</div>
              <div className="grid grid-cols-7">
                {Array.from({ length: range.start.getDay() }, (_, i) => <div key={`blank-${i}`} className="min-h-28 border-b border-r border-border bg-muted/20" />)}
                {eachDayOfInterval(range).map((d) => {
                  const mine = inRange.filter((p) => isSameDay(new Date(p.scheduled_for), d));
                  return (
                    <div key={d.toISOString()} className={`min-h-28 min-w-0 border-b border-r border-border p-1.5 ${isToday(d) ? "bg-primary/5" : ""}`}>
                      <span className={`text-xs font-medium ${isToday(d) ? "text-primary" : "text-muted-foreground"}`}>{format(d, "d")}</span>
                      <div className="mt-1 space-y-1">
                        {mine.slice(0, 3).map((p) => (
                          <button key={p.id} onClick={() => show(p)} title={titleOf(p)} aria-label={`${format(new Date(p.scheduled_for), "p")}: ${titleOf(p)}`}
                            className={`flex w-full items-center gap-1.5 rounded-md p-1 text-left ${p.status === "failed" || p.status === "partial" ? "bg-destructive/10" : p.status === "cancelled" ? "bg-muted/50 opacity-60" : "bg-primary/10 hover:bg-primary/20"}`}>
                            <AssetThumb asset={p.asset} className="h-8 w-8" />
                            <span className="min-w-0 text-[11px] leading-tight"><span className="block font-medium">{format(new Date(p.scheduled_for), "p")}</span><span className="block truncate text-muted-foreground">{titleOf(p)}</span></span>
                          </button>
                        ))}
                        {mine.length > 3 && <button onClick={() => { setDay(d); setParam({ view: "week" }); }} className="text-[11px] text-primary hover:underline">{mine.length - 3} more</button>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : listed.length ? (
          <ul className="space-y-3">
            {listed.map((p) => (
              <li key={p.id}>
                <button onClick={() => show(p)} className="glass-card flex w-full items-center gap-4 rounded-xl p-3 text-left hover:border-primary/40">
                  <AssetThumb asset={p.asset} className="h-16 w-16" />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-sm">{titleOf(p)}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">{format(new Date(p.scheduled_for), "EEE, MMM d, p")} · {(p.platforms ?? []).map(channelName).join(", ")}</span>
                  </span>
                  <PostStatus status={p.status} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="glass-card rounded-xl p-12 text-center">
            <Calendar className="mx-auto mb-4 h-12 w-12 text-muted-foreground" aria-hidden />
            <h3 className="mb-2 font-display text-lg font-semibold">{view === "week" ? "Nothing scheduled this week" : "No posts yet"}</h3>
            <p className="text-sm text-muted-foreground">Approve content in the Asset Library, then choose Schedule posts.</p>
          </div>
        )}
      </div>
      {composing && <PostComposer assetIds={assetIds} campaign={params.get("campaign") ?? ""} posts={posts ?? []} onClose={() => setParam({ compose: null, assets: null, campaign: null })} />}
      {open && <PostDetails key={`${open.id}-${open.scheduled_for}`} post={open} onClose={() => setParam({ post: null })} />}
    </DashboardLayout>
  );
};

export default SchedulerPage;
