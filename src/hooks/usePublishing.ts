import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useAuth } from "@/hooks/useAuth";
import { useUserRoles } from "@/hooks/useData";
import { callEdgeFunction } from "@/lib/edge-functions";
import { canAccess } from "@/lib/rbac";
import type { ReviewStatus } from "@/lib/publishing";

export type Asset = Tables<"asset_library">;
export type ChannelPost = Tables<"social_posts">;
export type Post = Tables<"scheduled_posts"> & { asset: Pick<Asset, "id" | "type" | "url" | "prompt"> | null; channels: ChannelPost[] };
export type Pipeline = Tables<"workflow_pipeline">;

export function useCanPublish() {
  const { data: roles, isLoading } = useUserRoles();
  return !isLoading && canAccess(roles, { minRole: "user" });
}

/** Everything that changes when content moves along. */
function useRefresh() {
  const qc = useQueryClient();
  return () => Promise.all([["assets"], ["posts"], ["scheduled-posts"], ["workflow-pipeline"], ["notifications"]].map((queryKey) => qc.invalidateQueries({ queryKey })));
}

export function usePosts() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["posts", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      // Newest first, so a long history never hides what is coming up.
      const { data, error } = await supabase.from("scheduled_posts")
        .select("*, asset:asset_library(id, type, url, prompt), channels:social_posts(*)")
        .eq("user_id", user!.id).order("scheduled_for", { ascending: false }).order("id").limit(1000);
      if (error) throw error;
      return data as unknown as Post[];
    },
    refetchInterval: (q) => q.state.data?.some((p) => p.status === "publishing") ? 10_000 : false,
  });
}

const publishDue = () => callEdgeFunction("publish-posts", {});

export function useSchedulePosts() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (v: { items: { asset_id: string | null; caption: string; hashtags: string[]; scheduled_for: string }[]; channelIds: string[]; campaignId: string | null; now: boolean }) => {
      const { error } = await supabase.rpc("schedule_content", {
        p_items: v.items, p_connection_ids: v.channelIds, p_campaign_id: v.campaignId ?? undefined, p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      if (error) throw error;
      if (v.now) await publishDue().catch(() => undefined);
    },
    onSuccess: async (_, v) => {
      await refresh();
      toast.success(v.now ? "Publishing started. Open the post to see its result." : v.items.length === 1 ? "Post scheduled." : `${v.items.length} posts scheduled.`);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useChangePost() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (v: { id: string; action: "reschedule" | "cancel" | "retry" | "remove"; when?: Date }) => {
      const { error } = await supabase.rpc("change_scheduled_post", { p_id: v.id, p_action: v.action, p_when: v.when?.toISOString() });
      if (error) throw error;
      if (v.action === "retry") await publishDue().catch(() => undefined);
    },
    onSuccess: async (_, v) => {
      await refresh();
      toast.success({ reschedule: "Post moved.", cancel: "Post cancelled.", retry: "Trying again.", remove: "Post removed." }[v.action]);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useReviewAsset() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (v: { id: string; status: ReviewStatus; note?: string }) => {
      const { error } = await supabase.from("asset_library").update({ review_status: v.status, review_note: v.note?.trim() || null }).eq("id", v.id).select("id").single();
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useWorkflowPipeline() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["workflow-pipeline", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase.from("workflow_pipeline").select("*");
      if (error) throw error;
      return new Map(data.map((row) => [row.workflow_id!, row]));
    },
    refetchInterval: (q) => [...(q.state.data?.values() ?? [])].some((p) => p.making) ? 10_000 : false,
  });
}

export function useRefreshResults() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: () => callEdgeFunction("collect-metrics", {}) as Promise<{ collected: number; total: number }>,
    onSuccess: async (r) => {
      await refresh();
      toast.success(r.total === 0 ? "There are no published posts to check yet." : `Results updated for ${r.collected} of ${r.total} posts.`);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

/** Which sign-ins Matango's Meta app is set up for. */
export function useChannelSignIns() {
  const { user } = useAuth();
  return useQuery({ queryKey: ["channel-sign-ins"], enabled: !!user, queryFn: () => callEdgeFunction("social-connect", { action: "status" }) as Promise<{ instagram: boolean; facebook: boolean }> });
}

export function useDisconnectChannel() {
  const qc = useQueryClient();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => callEdgeFunction("social-connect", { action: "disconnect", connection_id: id }),
    onSuccess: async () => {
      await Promise.all([refresh(), qc.invalidateQueries({ queryKey: ["social-connections"] })]);
      toast.success("Channel disconnected.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
