export function normalizeVideoLink(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) throw new Error("Enter a video URL.");
  if (trimmed.startsWith("/")) return trimmed;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Enter a full HTTP(S) URL or an internal path starting with /.");
  }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Only HTTP, HTTPS, or internal links are supported.");
  }
  return parsed.toString();
}

export function videoFileExtension(fileName: string): string {
  const parts = fileName.toLowerCase().split(".");
  const extension = parts.length > 1 ? parts.pop()!.replace(/[^a-z0-9]/g, "") : "";
  return extension && extension.length <= 10 ? extension : "mp4";
}
