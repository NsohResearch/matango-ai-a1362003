import { supabase } from "@/integrations/supabase/client";
import { uploadFile } from "@/lib/storage";
import { videoFileExtension } from "@/lib/video-asset";

/** Channels such as Instagram only take JPG, so other pictures are converted on the way in. */
async function asJpeg(file: Blob): Promise<Blob> {
  if (file.type === "image/jpeg") return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("This picture could not be read. Try a JPG or PNG.");
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => b ? resolve(b) : reject(new Error("This picture could not be prepared.")), "image/jpeg", 0.92));
}

interface LibraryFile {
  userId: string;
  file: Blob;
  title: string;
  fileName?: string;
  tags?: string[];
  workflowId?: string | null;
  /** Identifies a file within a workflow, so bringing it in twice adds it once. */
  sourceKey?: string | null;
  metadata?: Record<string, string | number>;
}

/** Stores a finished video or picture and lists it in the Asset Library, waiting for approval. */
export async function addToLibrary(f: LibraryFile): Promise<"added" | "already-there"> {
  const type = f.file.type.startsWith("video/") ? "video" : "image";
  if (f.workflowId && f.sourceKey) {
    const { data } = await supabase.from("asset_library").select("id").eq("workflow_id", f.workflowId).eq("source_key", f.sourceKey).maybeSingle();
    if (data) return "already-there";
  }
  const body = type === "image" ? await asJpeg(f.file) : f.file;
  const bucket = type === "video" ? "videos" : "content";
  const extension = type === "image" ? "jpg" : videoFileExtension(f.fileName ?? `video.${f.file.type.split("/")[1] === "quicktime" ? "mov" : f.file.type.split("/")[1]}`);
  const path = `${f.userId}/${crypto.randomUUID()}.${extension}`;
  const uploaded = await uploadFile(bucket, path, body, { contentType: body.type });
  if (uploaded.error) throw new Error(uploaded.error);
  const { error } = await supabase.from("asset_library").insert({
    user_id: f.userId, type, url: path, prompt: f.title, tags: [type, ...(f.tags ?? [])], workflow_id: f.workflowId ?? null, source_key: f.sourceKey ?? null,
    metadata: { ...f.metadata, storage_bucket: bucket, file_size: body.size, mime_type: body.type },
  });
  if (error) {
    await supabase.storage.from(bucket).remove([path]);
    if (error.code === "23505") return "already-there";
    throw error;
  }
  return "added";
}

export async function fileKey(file: Blob): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()));
  return Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("");
}
