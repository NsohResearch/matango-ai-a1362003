// Moves queued videos forward: starts clips, checks on them, saves them, joins
// them and files the result. Safe to run from several places at once, because
// every step first claims its row.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { encodeBase64 } from "jsr:@std/encoding@1/base64";
import { downloadVideo, GatewayError, generateVideo, getVideo, PaymentRequiredError, RateLimitError } from "npm:@lovable.dev/ai-gateway@0.4.1";
import type {} from "./ai-gateway/models.d.ts";
import { buildVideo } from "./videoFiles.ts";
import { FRAMES, OMNI, SEEDANCE, VEO, type Resolution, type VideoModel } from "./videoPlan.ts";

export interface StoredFile { bucket: string; path: string }

/** Everything needed to make one clip, saved on its render_jobs row. */
export interface ClipParams {
  task: "text" | "first-frame" | "references" | "audio" | "edit";
  prompt: string;
  duration: number;
  resolution: Resolution;
  base: "9:16" | "16:9";
  seed: number;
  images?: StoredFile[];
  audio?: StoredFile;
  source?: StoredFile;
}

interface RenderRow {
  id: string; user_id: string; video_job_id: string; status: string; params: ClipParams; provider_model: VideoModel;
  provider_job_id: string | null; retry_count: number; submitted_at: string | null; clip_index: number; clip_path: string | null; progress: number;
}

const STALE_MS = 5 * 60_000;
const GIVE_UP_MS = 90 * 60_000;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

const SAFETY = "This was declined by the video safety rules. Change the description or picture and try again. Your credits were returned.";
const FAILED = "The video could not be made. Your credits were returned, so you can try again.";
const PAUSED = "Video generation is temporarily unavailable. Your credits were returned. Please try again later.";

const looksUnsafe = (text: string) => /safety|policy|moderat|prohibited|blocked|sensitive|responsible|content_filter|copyright/i.test(text);

function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

async function readBase64(admin: SupabaseClient, f: StoredFile) {
  const { data, error } = await admin.storage.from(f.bucket).download(f.path);
  if (error || !data) throw new Error(`Could not read ${f.bucket} file: ${error?.message}`);
  return { data: encodeBase64(await data.arrayBuffer()), mime: data.type || "application/octet-stream" };
}

async function submit(admin: SupabaseClient, model: VideoModel, p: ClipParams): Promise<string> {
  const images = await Promise.all((p.images ?? []).map((i) => readBase64(admin, i)));
  if (model === VEO) {
    const pictures = images.map((i) => ({ bytesBase64Encoded: i.data, mimeType: i.mime }));
    const shared = { aspectRatio: p.base, sampleCount: 1 as const, seed: p.seed, generateAudio: true };
    const resolution = p.resolution as "720p" | "1080p" | "4k";
    if (p.task === "references") {
      return (await generateVideo({ model: VEO, instances: [{ prompt: p.prompt, referenceImages: pictures.map((image) => ({ image, referenceType: "asset" as const })) }], parameters: { ...shared, resolution, durationSeconds: 8 } })).id;
    }
    const instance = { prompt: p.prompt, ...(p.task === "first-frame" && { image: pictures[0] }) };
    return resolution === "720p"
      ? (await generateVideo({ model: VEO, instances: [instance], parameters: { ...shared, resolution, durationSeconds: p.duration as 4 | 6 | 8 } })).id
      : (await generateVideo({ model: VEO, instances: [instance], parameters: { ...shared, resolution, durationSeconds: 8 } })).id;
  }
  if (model === SEEDANCE) {
    const audio = await readBase64(admin, p.audio!);
    return (await generateVideo({
      model: SEEDANCE, prompt: p.prompt, duration: p.duration, resolution: p.resolution as "480p" | "720p" | "1080p" | "4k", aspect_ratio: p.base, generate_audio: true, seed: p.seed,
      reference_audios: [`data:audio/mpeg;base64,${audio.data}`],
      ...(images.length && { reference_images: images.map((i) => `data:${i.mime};base64,${i.data}`) }),
    })).id;
  }
  const text = { type: "text" as const, text: p.prompt };
  if (p.task === "edit") {
    const source = await readBase64(admin, p.source!);
    return (await generateVideo({
      model: OMNI, input: [{ type: "video", data: source.data, mime_type: "video/mp4" }, text],
      response_format: { type: "video", duration: `${p.duration}s`, resolution: p.resolution as "360p" | "720p" | "1080p" | "4k" },
      generation_config: { video_config: { task: "edit" } },
    })).id;
  }
  const task = p.task === "first-frame" ? "image_to_video" : p.task === "references" ? "reference_to_video" : "text_to_video";
  return (await generateVideo({
    model: OMNI, input: [...images.map((i) => ({ type: "image" as const, data: i.data, mime_type: i.mime })), text],
    response_format: { type: "video", duration: `${p.duration}s`, resolution: p.resolution as "360p" | "720p" | "1080p" | "4k", aspect_ratio: p.base },
    generation_config: { video_config: { task }, seed: p.seed },
  })).id;
}

export async function failVideo(admin: SupabaseClient, jobId: string, message: string, detail: unknown) {
  console.error("video failed", jobId, message, detail instanceof Error ? `${detail.name}: ${detail.message}` : detail);
  check(await admin.rpc("fail_video_job", { p_job: jobId, p_error: message }));
}

async function startQueued(admin: SupabaseClient, userId?: string) {
  const claimed = check(await admin.rpc("claim_render_jobs", { p_user: userId ?? null })) as RenderRow[];
  for (const row of claimed) {
    try {
      const id = await submit(admin, row.provider_model, row.params);
      check(await admin.from("render_jobs").update({ status: "processing", provider_job_id: id, submitted_at: new Date().toISOString() }).eq("id", row.id));
      check(await admin.from("video_jobs").update({ status: "processing" }).eq("id", row.video_job_id).eq("status", "queued"));
    } catch (e) {
      if (e instanceof RateLimitError && row.retry_count < 20) {
        check(await admin.from("render_jobs").update({
          status: "queued", retry_count: row.retry_count + 1, next_retry_at: new Date(Date.now() + Math.max(30, e.retryAfter ?? 0) * 1000).toISOString(),
        }).eq("id", row.id));
        continue;
      }
      const why = e instanceof GatewayError ? e.remoteMessage ?? e.message : String(e);
      check(await admin.from("render_jobs").update({ status: "failed", error_message: why.slice(0, 500), failed_at: new Date().toISOString() }).eq("id", row.id));
      await failVideo(admin, row.video_job_id, e instanceof PaymentRequiredError ? PAUSED : looksUnsafe(why) ? SAFETY : FAILED, why);
    }
  }
}

/** Streams a file into storage without holding it in memory. */
async function upload(path: string, body: ReadableStream<Uint8Array>) {
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/storage/v1/object/videos/${path}`, {
    method: "POST", body, headers: { Authorization: `Bearer ${key}`, apikey: key, "Content-Type": "video/mp4", "x-upsert": "true", "cache-control": "max-age=3600" },
  });
  if (!res.ok) throw new Error(`Saving the video failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  await res.body?.cancel();
}

async function checkRunning(admin: SupabaseClient, row: RenderRow) {
  const state = await getVideo(row.provider_job_id!) as { status?: string; progress?: number; error?: { code?: string; message?: string } };
  if (state.status === "failed") {
    const why = `${state.error?.code ?? ""} ${state.error?.message ?? ""}`.trim();
    check(await admin.from("render_jobs").update({ status: "failed", error_message: why.slice(0, 500), failed_at: new Date().toISOString() }).eq("id", row.id));
    return failVideo(admin, row.video_job_id, looksUnsafe(why) ? SAFETY : FAILED, why);
  }
  if (state.status !== "completed") {
    if (Date.parse(row.submitted_at ?? "") < Date.now() - GIVE_UP_MS) return failVideo(admin, row.video_job_id, FAILED, "timed out");
    // The models rarely report progress, so estimate from a typical two-minute clip.
    const waited = (Date.now() - Date.parse(row.submitted_at ?? "")) / 1000;
    const progress = Math.max(row.progress, Math.min(95, state.progress || Math.round(95 * (1 - Math.exp(-waited / 60)))));
    check(await admin.from("render_jobs").update({ progress }).eq("id", row.id).eq("status", "processing"));
    return;
  }
  const mine = check(await admin.from("render_jobs").update({ status: "saving", lease_at: new Date().toISOString() }).eq("id", row.id).eq("status", "processing").select("id"));
  if (!mine?.length) return;
  const clipPath = `${row.user_id}/${row.video_job_id}/clip-${row.clip_index}.mp4`;
  await upload(clipPath, (await downloadVideo(row.provider_job_id!)).body!);
  check(await admin.from("render_jobs").update({ status: "completed", progress: 100, clip_path: clipPath, completed_at: new Date().toISOString() }).eq("id", row.id));
}

async function toDisk(admin: SupabaseClient, f: StoredFile, path: string) {
  const { data, error } = await admin.storage.from(f.bucket).createSignedUrl(f.path, 600);
  if (error) throw new Error(error.message);
  const res = await fetch(data.signedUrl);
  if (!res.ok || !res.body) throw new Error(`Could not read a clip (${res.status})`);
  const file = await Deno.open(path, { write: true, create: true, truncate: true });
  await res.body.pipeTo(file.writable);
}

// deno-lint-ignore no-explicit-any
async function finish(admin: SupabaseClient, job: any, clips: RenderRow[]) {
  if (job.attempts >= 3) return failVideo(admin, job.id, FAILED, "joining failed three times");
  const claimed = check(await admin.from("video_jobs").update({ assembling_at: new Date().toISOString(), attempts: job.attempts + 1, progress: 97 })
    .eq("id", job.id).eq("attempts", job.attempts).in("status", ["queued", "processing"])
    .or(`assembling_at.is.null,assembling_at.lt.${ago(STALE_MS)}`).select("id"));
  if (!claimed?.length) return;

  const request = job.input_refs ?? {};
  const cut = FRAMES[request.format_preset]?.cut ?? null;
  const soundtrack: StoredFile | null = request.audio_mode === "soundtrack" && request.audio_path ? { bucket: "training-images", path: request.audio_path } : null;
  let path = clips[0].clip_path!;
  let made = { seconds: 0, width: 0, height: 0 };
  const dir = await Deno.makeTempDir();
  try {
    const files = clips.map((_, i) => `${dir}/${i}.mp4`);
    for (let i = 0; i < clips.length; i++) await toDisk(admin, { bucket: "videos", path: clips[i].clip_path! }, files[i]);
    const sound = soundtrack && `${dir}/sound.mp3`;
    if (soundtrack) await toDisk(admin, soundtrack, sound!);
    made = await buildVideo({ clips: files, out: `${dir}/out.mp4`, cut, soundtrack: sound });
    path = `${job.user_id}/${job.id}/video.mp4`;
    await upload(path, (await Deno.open(`${dir}/out.mp4`)).readable);
    const bytes = (await Deno.stat(`${dir}/out.mp4`)).size;
    const media = check(await admin.from("media_objects").upsert({
      user_id: job.user_id, bucket: "videos", object_key: path, mime_type: "video/mp4", type: "video",
      size_bytes: bytes, width: made.width, height: made.height, duration_ms: Math.round(made.seconds * 1000),
    }, { onConflict: "bucket,object_key" }).select("id").single());

    const done = check(await admin.from("video_jobs").update({ status: "completed", progress: 100, output_url: path, error: null, completed_at: new Date().toISOString() })
      .eq("id", job.id).in("status", ["queued", "processing"]).select("id"));
    if (!done?.length) return;
    check(await admin.from("video_outputs").insert({
      user_id: job.user_id, video_job_id: job.id, format_preset: request.format_preset, aspect_ratio: request.aspect_ratio, width: made.width, height: made.height,
      quality: request.quality, is_preview: job.is_preview, status: "completed", output_url: path, credit_cost: job.credits_charged, media_object_id: media!.id,
    }));
    if (!job.is_preview) {
      check(await admin.from("asset_library").insert({
        user_id: job.user_id, type: "video", url: path, prompt: job.title, model: clips[0].provider_model, media_object_id: media!.id, workflow_id: job.workflow_id,
        tags: ["video", job.job_type, request.aspect_ratio].filter(Boolean),
        metadata: { video_job_id: job.id, seconds: Math.round(made.seconds), width: made.width, height: made.height },
      }));
    }
    check(await admin.from("video_audit_log").insert({ user_id: job.user_id, action: "video_completed", metadata: { video_job_id: job.id, clips: clips.length, seconds: made.seconds } }));
  } catch (e) {
    console.error("finishing video failed", job.id, e);
    // Release it so the next pass can try again.
    await admin.from("video_jobs").update({ assembling_at: null }).eq("id", job.id).in("status", ["queued", "processing"]);
  } finally {
    await Deno.remove(dir, { recursive: true }).catch(() => {});
  }
}

/** One pass over the queue, for one person or for everyone. Returns how many videos are still in progress. */
export async function advanceVideos(admin: SupabaseClient, userId?: string): Promise<number> {
  // A clip whose submission was cut off may already be running and billed, so it is never sent twice.
  const lost = check(await admin.from("render_jobs").select("video_job_id").eq("status", "submitting").lt("lease_at", ago(STALE_MS)).limit(20));
  for (const row of lost ?? []) await failVideo(admin, row.video_job_id, FAILED, "submission was interrupted");
  check(await admin.from("render_jobs").update({ status: "processing" }).eq("status", "saving").lt("lease_at", ago(STALE_MS)));

  let running = admin.from("render_jobs").select("*").eq("status", "processing").order("submitted_at").limit(20);
  if (userId) running = running.eq("user_id", userId);
  for (const row of (check(await running) ?? []) as RenderRow[]) {
    try { await checkRunning(admin, row); } catch (e) { console.error("checking clip failed", row.id, e); }
  }

  let open = admin.from("video_jobs").select("*, render_jobs(*)").in("status", ["queued", "processing"]).eq("provider", "lovable-ai").order("created_at").limit(50);
  if (userId) open = open.eq("user_id", userId);
  const jobs = check(await open) ?? [];
  for (const { render_jobs, ...job } of jobs) {
    const clips = (render_jobs as RenderRow[]).sort((a, b) => a.clip_index - b.clip_index);
    if (clips.length && clips.every((c) => c.status === "completed" && c.clip_path)) {
      await finish(admin, job, clips);
    } else {
      const progress = Math.round(clips.reduce((n, c) => n + c.progress, 0) / Math.max(1, clips.length) * 0.95);
      if (progress > job.progress) check(await admin.from("video_jobs").update({ progress }).eq("id", job.id).in("status", ["queued", "processing"]));
    }
  }
  await startQueued(admin, userId);
  return jobs.length;
}
