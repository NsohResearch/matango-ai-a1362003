import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useAuth } from "@/hooks/useAuth";
import { useVideoJobs } from "@/hooks/useData";
import { getPublicUrl, uploadFile } from "@/lib/storage";
import { planClips, priceVideo, totalSeconds, type Keep, type Scene, type VideoEngine, type VideoMode, type VideoQuality, type VideoStyle } from "@/lib/video-studio";

export type VideoJob = Tables<"video_jobs">;

/** The settings a video was made with, saved with it so it can be rendered again. */
export interface VideoRequest {
  job_type: Exclude<VideoMode, "retake">;
  source: "idea" | "script" | "storyboard" | "director";
  title?: string;
  engine: VideoEngine;
  quality: VideoQuality;
  format_preset: string;
  scenes: Scene[];
  style: VideoStyle;
  influencer_id?: string | null;
  script_id?: string | null;
  project_id?: string | null;
  workflow_id?: string | null;
  image_paths?: string[];
  audio_path?: string | null;
  audio_mode?: "speak" | "soundtrack" | null;
  lip_sync?: boolean;
}
export interface SavedRequest extends VideoRequest { aspect_ratio: string; clip_seconds: number[]; with_pictures: boolean }
export interface RetakeRequest { job_id: string; clip_index: number; start: number; end: number; prompt: string; keep: Keep }

export const savedRequest = (job: VideoJob) => job.input_refs as unknown as Partial<SavedRequest>;
export const isRendering = (job: VideoJob) => job.status === "queued" || job.status === "processing";
export const videoUrl = (job: VideoJob) => !job.output_url ? null : job.output_url.startsWith("http") ? job.output_url : getPublicUrl("videos", job.output_url);

async function videoService<T>(body: Record<string, unknown>): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/process-video-job`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${session?.access_token ?? ""}` },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "The video service did not answer. Please try again.");
  return data;
}

/** Sends the same request with the same id until it succeeds, so a retry is never charged twice. */
function useOnceOnly() {
  const last = useRef<{ key: string; id: string } | null>(null);
  return async <T,>(body: Record<string, unknown>) => {
    const key = JSON.stringify(body);
    if (last.current?.key !== key) last.current = { key, id: crypto.randomUUID() };
    const result = await videoService<T>({ ...body, request_id: last.current.id });
    last.current = null;
    return result;
  };
}

function useStarter<V extends object>(action: "create" | "retake") {
  const qc = useQueryClient();
  const send = useOnceOnly();
  return useMutation({
    mutationFn: (values: V) => send<{ id: string; credits: number }>({ action, ...values }),
    onSuccess: async () => {
      qc.invalidateQueries({ queryKey: ["profile"] });
      await qc.invalidateQueries({ queryKey: ["video-jobs"] });
      toast.success("Your video is being made. It usually takes one to three minutes per scene.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
export const useStartVideo = () => useStarter<VideoRequest>("create");
export const useRetakeVideo = () => useStarter<RetakeRequest>("retake");

export function useDirector() {
  const qc = useQueryClient();
  const send = useOnceOnly();
  return useMutation({
    mutationFn: (v: { idea: string; seconds: number; engine: VideoEngine }) => send<{ scenes: Scene[] }>({ action: "direct", ...v }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profile"] }),
    onError: (e: Error) => toast.error(e.message),
  });
}

/** The exact price of a request, worked out the same way as the service that charges it. */
export function quote(r: VideoRequest, withPictures: boolean) {
  const clips = planClips({ mode: r.job_type, engine: r.engine, quality: r.quality, scenes: r.scenes, merge: r.source === "script", withPictures });
  const seconds = totalSeconds(clips);
  return { clips, seconds, credits: priceVideo({ mode: r.job_type, engine: r.engine, quality: r.quality, seconds, lipSync: r.lip_sync || r.audio_mode === "speak" }) };
}

/** Lists videos and keeps unfinished ones moving while a page is open. */
export function useStudioVideos() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const jobs = useVideoJobs();
  const list = jobs.data as VideoJob[] | undefined;
  useQuery({
    queryKey: ["video-sync", user?.id],
    enabled: !!list?.some((j) => isRendering(j) && j.provider === "lovable-ai"),
    refetchInterval: 6000,
    queryFn: async () => {
      const result = await videoService<{ open: number }>({ action: "sync" });
      await qc.invalidateQueries({ queryKey: ["video-jobs"] });
      if (!result.open) {
        qc.invalidateQueries({ queryKey: ["assets"] });
        qc.invalidateQueries({ queryKey: ["workflow-pipeline"] });
        qc.invalidateQueries({ queryKey: ["profile"] });
      }
      return result;
    },
  });
  return { ...jobs, data: list };
}

/** Saves a picture or recording in the person's private folder and returns its path. */
export function useStudioUpload() {
  const { user } = useAuth();
  return async (file: Blob, folder: string, extension: string) => {
    if (!user) throw new Error("Please sign in.");
    const { path, error } = await uploadFile("training-images", `${user.id}/${folder}/${crypto.randomUUID()}.${extension}`, file);
    if (error) throw new Error(`The file could not be uploaded: ${error}`);
    return path;
  };
}
