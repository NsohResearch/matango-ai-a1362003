import DashboardLayout from "@/components/DashboardLayout";
import { Library, Loader2, Search, Grid, List, Image, Film, Download, Trash2, SlidersHorizontal, ClipboardCheck, CalendarPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useAssetLibrary, useDeleteAsset } from "@/hooks/useData";
import { useState, useMemo, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { resolveAssetUrl, getDownloadUrl } from "@/lib/storage";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import AssetUploadDialog from "@/components/assets/AssetUploadDialog";
import AssetReview, { ReviewBadge } from "@/components/assets/AssetReview";
import AssetVideoPreview from "@/components/assets/AssetVideoPreview";

const AssetLibraryPage = () => {
  const { data: assets, isLoading } = useAssetLibrary();
  const deleteAsset = useDeleteAsset();
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "all";
  const workflowId = params.get("workflow");
  const setParam = (key: string, value: string | null) => setParams((previous) => {
    const next = new URLSearchParams(previous);
    if (value) next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true });
  const reviewing = assets?.find((a) => a.id === params.get("review"));
  const toReview = assets?.filter((a) => a.review_status === "needs_review").length ?? 0;
  const { data: workflows } = useQuery({
    queryKey: ["workflow-titles"],
    enabled: !!assets?.some((a) => a.workflow_id),
    queryFn: async () => {
      const { data, error } = await supabase.from("museflow_workflows").select("id, title");
      if (error) throw error;
      return new Map(data.map((w) => [w.id, w.title]));
    },
  });
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [filter, setFilter] = useState("all");
  const [dateRange, setDateRange] = useState<"all" | "7d" | "30d" | "90d">("all");
  const [modelFilter, setModelFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest">("newest");
  const [showFilters, setShowFilters] = useState(false);
  const [resolvedUrls, setResolvedUrls] = useState<Record<string, string>>({});

  // Resolve storage paths to URLs on-demand
  const resolveUrl = useCallback(async (id: string, url: string | null, type: string) => {
    if (!url || resolvedUrls[id]) return;
    const resolved = await resolveAssetUrl(url, type === "video" ? "videos" : "content", true);
    if (resolved) {
      setResolvedUrls((prev) => ({ ...prev, [id]: resolved }));
    }
  }, [resolvedUrls]);

  // Extract unique models for filter dropdown
  const models = useMemo(() => {
    const set = new Set<string>();
    assets?.forEach((a) => { if (a.model) set.add(a.model); });
    return Array.from(set);
  }, [assets]);

  const filtered = useMemo(() => {
    const now = new Date();
    return (assets || [])
      .filter((a) => {
        const matchSearch = !search || (a.prompt || "").toLowerCase().includes(search.toLowerCase());
        const matchType = filter === "all" || a.type === filter;
        const matchModel = modelFilter === "all" || a.model === modelFilter;
        let matchDate = true;
        if (dateRange !== "all") {
          const days = dateRange === "7d" ? 7 : dateRange === "30d" ? 30 : 90;
          const cutoff = new Date(now);
          cutoff.setDate(cutoff.getDate() - days);
          matchDate = new Date(a.created_at) >= cutoff;
        }
        return matchSearch && matchType && matchModel && matchDate && (status === "all" || a.review_status === status) && (!workflowId || a.workflow_id === workflowId);
      })
      .sort((a, b) => {
        const da = new Date(a.created_at).getTime();
        const db = new Date(b.created_at).getTime();
        return sortBy === "newest" ? db - da : da - db;
      });
  }, [assets, search, filter, dateRange, modelFilter, sortBy, status, workflowId]);

  const handleDownload = async (asset: { id: string; url: string | null; type: string; prompt?: string | null }) => {
    if (!asset.url) { toast.error("No file available for download"); return; }
    try {
      // If it's a full URL, download directly
      if (asset.url.startsWith("http") || asset.url.startsWith("data:") || asset.url.startsWith("/")) {
        const link = document.createElement("a");
        link.href = asset.url;
        link.download = `matango-${asset.type}-${asset.id.slice(0, 8)}`;
        link.click();
        return;
      }
      // Otherwise resolve from storage
      const bucket = asset.type === "video" ? "videos" : "content";
      const downloadUrl = await getDownloadUrl(bucket, asset.url, `matango-${asset.type}-${asset.id.slice(0, 8)}`);
      if (downloadUrl) {
        window.open(downloadUrl, "_blank");
      } else {
        toast.error("Failed to generate download link");
      }
    } catch {
      toast.error("Download failed");
    }
  };

  const handleDelete = (asset: { id: string; prompt?: string | null }) => {
    if (!confirm(`Delete "${asset.prompt || "this asset"}"? This cannot be undone.`)) return;
    deleteAsset.mutate(asset.id);
  };

  // Get display URL for an asset
  const getDisplayUrl = (asset: { id: string; url: string | null; type: string }) => {
    if (resolvedUrls[asset.id]) return resolvedUrls[asset.id];
    if (asset.url?.startsWith("http") || asset.url?.startsWith("data:") || asset.url?.startsWith("/")) return asset.url;
    // Trigger async resolve
    if (asset.url) resolveUrl(asset.id, asset.url, asset.type);
    return null;
  };

  return (
    <DashboardLayout>
      <div className="p-6 lg:p-8 max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="font-display text-3xl font-bold flex items-center gap-2">
              <Library className="h-8 w-8 text-primary" /> Asset Library
            </h1>
            <p className="mt-1 text-muted-foreground">Review finished videos and pictures. Approved content can be scheduled.</p>
          </div>
          <div className="flex items-center gap-2">
            <AssetUploadDialog />
            <button aria-label="Grid view" aria-pressed={viewMode === "grid"} onClick={() => setViewMode("grid")} className={`p-2 rounded-lg ${viewMode === "grid" ? "bg-primary/10 text-primary" : "text-muted-foreground"}`}><Grid className="h-4 w-4" /></button>
            <button aria-label="List view" aria-pressed={viewMode === "list"} onClick={() => setViewMode("list")} className={`p-2 rounded-lg ${viewMode === "list" ? "bg-primary/10 text-primary" : "text-muted-foreground"}`}><List className="h-4 w-4" /></button>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 mb-3">
          <div className="relative min-w-48 flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input value={search} onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-border bg-secondary text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              placeholder="Search assets..." />
          </div>
          <div className="flex rounded-lg border border-border overflow-hidden">
            {["all", "image", "video"].map((f) => (
              <button key={f} onClick={() => setFilter(f)}
                className={`px-3 py-2 text-xs font-medium capitalize ${filter === f ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{f}</button>
            ))}
          </div>
          <button onClick={() => setShowFilters(!showFilters)}
            className={`px-3 py-2 rounded-lg border border-border text-xs font-medium flex items-center gap-1.5 ${showFilters ? "bg-primary/10 text-primary border-primary/30" : "text-muted-foreground"}`}>
            <SlidersHorizontal className="h-3.5 w-3.5" /> Filters
          </button>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Approval">
          {([["all", "All"], ["needs_review", `Needs review (${toReview})`], ["approved", "Approved"], ["changes_requested", "Changes requested"]] as const).map(([value, label]) => (
            <button key={value} aria-pressed={status === value} onClick={() => setParam("status", value === "all" ? null : value)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium ${status === value ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:text-foreground"}`}>{label}</button>
          ))}
          {workflowId && <button onClick={() => setParam("workflow", null)} className="rounded-full border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary">AAOCrew: {workflows?.get(workflowId) ?? "one workflow"} · Show all</button>}
        </div>

        {/* Advanced Filters */}
        {showFilters && (
          <div className="flex gap-3 mb-4 p-3 rounded-lg bg-secondary/50 border border-border flex-wrap items-end">
            <div>
              <label className="text-[10px] font-medium text-muted-foreground mb-1 block">Date Range</label>
              <div className="flex rounded-lg border border-border overflow-hidden">
                {([["all", "All"], ["7d", "7 days"], ["30d", "30 days"], ["90d", "90 days"]] as const).map(([val, label]) => (
                  <button key={val} onClick={() => setDateRange(val)}
                    className={`px-2.5 py-1.5 text-[10px] font-medium ${dateRange === val ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {models.length > 0 && (
              <div>
                <label className="text-[10px] font-medium text-muted-foreground mb-1 block">Model</label>
                <select value={modelFilter} onChange={(e) => setModelFilter(e.target.value)}
                  className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/50">
                  <option value="all">All models</option>
                  {models.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="text-[10px] font-medium text-muted-foreground mb-1 block">Sort</label>
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value as "newest" | "oldest")}
                className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/50">
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </div>
            <span className="text-[10px] text-muted-foreground ml-auto self-end pb-1">{filtered.length} asset{filtered.length !== 1 ? "s" : ""}</span>
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : filtered.length > 0 ? (
          viewMode === "grid" ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {filtered.map((a) => {
                const displayUrl = getDisplayUrl(a);
                return (
                  <div key={a.id} className="glass-card rounded-xl overflow-hidden group">
                    <div className={`${a.type === "video" ? "aspect-video" : "aspect-square"} bg-muted flex items-center justify-center`}>
                      {displayUrl ? (
                        a.type === "video" ? (
                          <AssetVideoPreview src={displayUrl} title={a.prompt || "Untitled video"} className="h-full w-full" />
                        ) : (
                          <img src={displayUrl} alt="" className="w-full h-full object-cover" />
                        )
                      ) : (
                        a.type === "video" ? <Film className="h-8 w-8 text-muted-foreground" /> : <Image className="h-8 w-8 text-muted-foreground" />
                      )}
                    </div>
                    <div className="p-3">
                      <p className="text-xs text-muted-foreground line-clamp-1">{a.prompt || "No prompt"}</p>
                      {/* AI tags */}
                      {a.tags && a.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {a.tags.slice(0, 3).map((tag: string) => (
                            <Badge key={tag} variant="outline" className="text-[9px] px-1.5 py-0 h-4">{tag}</Badge>
                          ))}
                          {a.tags.length > 3 && <span className="text-[9px] text-muted-foreground">+{a.tags.length - 3}</span>}
                        </div>
                      )}
                      <div className="mt-2"><ReviewBadge status={a.review_status} /></div>
                      <button onClick={() => setParam("review", a.id)} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary/10 px-3 py-2 text-xs font-medium text-primary hover:bg-primary/20">
                        {a.review_status === "approved" ? <><CalendarPlus className="h-3.5 w-3.5" /> Schedule</> : <><ClipboardCheck className="h-3.5 w-3.5" /> Review</>}
                      </button>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-[10px] text-muted-foreground">{a.model ? `${a.model} · ` : ""}v{a.version || 1}</span>
                        <div className="flex gap-1">
                          <button onClick={() => handleDownload(a)} className="p-1 rounded text-muted-foreground hover:text-foreground" title="Download">
                            <Download className="h-3 w-3" />
                          </button>
                          <button onClick={() => handleDelete(a)} className="p-1 rounded text-muted-foreground hover:text-destructive" aria-label={`Delete ${a.prompt || "asset"}`} title="Delete">
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map((a) => {
                const displayUrl = getDisplayUrl(a);
                return (
                  <div key={a.id} className="glass-card rounded-xl p-3 flex flex-col sm:flex-row sm:items-center gap-4">
                    {a.type === "video" && displayUrl ? (
                      <AssetVideoPreview
                        src={displayUrl}
                        title={a.prompt || "Untitled video"}
                        className="aspect-video w-full shrink-0 rounded-lg sm:w-48"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                        {a.type === "image" ? <Image className="h-4 w-4 text-muted-foreground" /> : <Film className="h-4 w-4 text-muted-foreground" />}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm truncate">{a.prompt || "No prompt"}</p>
                      <div className="flex items-center gap-2">
                        <p className="text-xs text-muted-foreground">{a.type} • v{a.version || 1} • {a.model || "default"}</p>
                        {a.tags && a.tags.length > 0 && (
                          <div className="flex gap-1">
                            {a.tags.slice(0, 3).map((tag: string) => (
                              <Badge key={tag} variant="outline" className="text-[9px] px-1.5 py-0 h-4">{tag}</Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <ReviewBadge status={a.review_status} />
                      <button onClick={() => setParam("review", a.id)} className="rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/20">{a.review_status === "approved" ? "Schedule" : "Review"}</button>
                      <button onClick={() => handleDownload(a)} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted" title="Download">
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => handleDelete(a)} className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10" aria-label={`Delete ${a.prompt || "asset"}`} title="Delete">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <span className="text-xs text-muted-foreground sm:ml-auto">{new Date(a.created_at).toLocaleDateString()}</span>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          <div className="glass-card rounded-xl p-12 text-center">
            <Library className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="font-display text-lg font-semibold mb-2">{assets?.length ? "Nothing matches these filters" : "Nothing here yet"}</h3>
            <p className="text-sm text-muted-foreground">{assets?.length ? "Choose All to see everything in your library." : "Finished videos from AAOCrew and Content Studio appear here. You can also upload your own."}</p>
          </div>
        )}
      </div>
      {reviewing && <AssetReview key={reviewing.id} asset={reviewing} workflowTitle={reviewing.workflow_id ? workflows?.get(reviewing.workflow_id) : undefined} onClose={() => setParam("review", null)} />}
    </DashboardLayout>
  );
};

export default AssetLibraryPage;
