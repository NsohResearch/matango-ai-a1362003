export * from "../../supabase/functions/_shared/videoPlan";

export interface VideoJobLike { id: string; retake_parent_id: string | null; created_at: string }

/** All versions of a video, oldest first: the original and every retake made from it. */
export function versionsOf<T extends VideoJobLike>(jobs: T[], id: string): T[] {
  const byId = new Map(jobs.map((j) => [j.id, j]));
  let root = id;
  for (let parent = byId.get(root)?.retake_parent_id; parent && byId.has(parent); parent = byId.get(root)?.retake_parent_id) root = parent;
  const family = new Set([root]);
  for (let size = 0; size !== family.size;) {
    size = family.size;
    jobs.forEach((j) => j.retake_parent_id && family.has(j.retake_parent_id) && family.add(j.id));
  }
  return jobs.filter((j) => family.has(j.id)).sort((a, b) => a.created_at.localeCompare(b.created_at));
}
