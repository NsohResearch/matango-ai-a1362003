// Publishing to Facebook Pages and Instagram professional accounts, and reading
// back their results. Pure requests, so the steps are tested without an account.
const VERSION = "v27.0";
export const GRAPH = `https://graph.facebook.com/${VERSION}`;

export type ChannelPlatform = "facebook" | "instagram";

/** What each sign-in configuration in Matango's Meta app must ask for. */
export const PERMISSIONS: Record<ChannelPlatform, string[]> = {
  instagram: ["instagram_basic", "instagram_content_publish", "instagram_manage_insights"],
  facebook: ["pages_show_list", "pages_read_engagement", "pages_manage_posts", "read_insights", "business_management"],
};

export class ChannelError extends Error {
  constructor(message: string, public reconnect = false) { super(message); }
}
/** The network may have acted, so trying again could post twice. */
export class UnconfirmedError extends Error {}

export interface Outgoing {
  platform: ChannelPlatform;
  accountId: string;
  token: string;
  caption: string;
  media: { kind: "image" | "video"; url: string } | null;
  /** The Instagram upload started on an earlier pass. */
  ref?: string | null;
}
export type Outcome = { state: "published"; id: string; permalink: string | null } | { state: "processing"; ref: string };

type Params = Record<string, string>;
// deno-lint-ignore no-explicit-any
export async function graph(path: string, token: string, params: Params = {}, method: "GET" | "POST" = "GET"): Promise<any> {
  const query = new URLSearchParams(params);
  const res = await fetch(`${GRAPH}/${path}${method === "GET" && String(query) ? `?${query}` : ""}`, {
    method, headers: token ? { Authorization: `Bearer ${token}` } : {}, ...(method === "POST" && { body: query }), signal: AbortSignal.timeout(60_000),
  });
  const body = await res.json().catch(() => null);
  if (res.ok && body && !body.error) return body;
  const error = body?.error ?? {};
  // 190 is an ended sign-in; 10 and 200-299 are missing permissions.
  const reconnect = error.code === 190 || error.code === 10 || (error.code >= 200 && error.code < 300);
  throw new ChannelError(error.error_user_msg || error.message || `The network answered with an error (${res.status}).`, reconnect);
}

export interface MetaApp { id: string; secret: string; configs: Record<ChannelPlatform, string> }

/** Meta's sign-in page. Instagram uses Unified Login, which accepts an Instagram or a Facebook login. */
export function signInUrl(platform: ChannelPlatform, app: MetaApp, redirectUri: string, state: string) {
  const url = new URL(`https://www.facebook.com/${VERSION}/dialog/oauth`);
  url.search = new URLSearchParams({
    client_id: app.id, config_id: app.configs[platform], redirect_uri: redirectUri, response_type: "code", display: "popup", state,
    // Without this, someone already in Facebook is never offered the Instagram login.
    ...(platform === "instagram" && { prompt: "login" }),
  }).toString();
  return url.toString();
}

export interface SharedChannel { platform: ChannelPlatform; id: string; name: string; token: string }

/** The accounts a person shared when they signed in, each with the key that publishes to it. */
export async function sharedChannels(platform: ChannelPlatform, app: MetaApp, redirectUri: string, code: string): Promise<SharedChannel[]> {
  const secrets = { client_id: app.id, client_secret: app.secret };
  const { access_token } = await graph("oauth/access_token", "", { ...secrets, redirect_uri: redirectUri, code });
  if (platform === "instagram") {
    // One business key covers every account shared. No Facebook Page is involved.
    const { data } = await graph("me/assigned_instagram_accounts", access_token, { fields: "id,username", limit: "100" });
    return (data ?? []).map((a: { id: string; username?: string }) => ({ platform, id: a.id, name: a.username ?? a.id, token: access_token }));
  }
  const long = await graph("oauth/access_token", "", { ...secrets, grant_type: "fb_exchange_token", fb_exchange_token: access_token });
  // Keys for Pages made from a long-lived sign-in do not expire on their own.
  const { data } = await graph("me/accounts", long.access_token, { fields: "id,name,access_token", limit: "100" });
  return (data ?? []).filter((p: { access_token?: string }) => p.access_token)
    .map((p: { id: string; name: string; access_token: string }) => ({ platform, id: p.id, name: p.name, token: p.access_token }));
}

/** Runs the one request that makes a post public. Only a clear answer counts as a failure. */
async function goLive(path: string, token: string, params: Params) {
  try {
    return await graph(path, token, params, "POST");
  } catch (e) {
    if (e instanceof ChannelError) throw e;
    throw new UnconfirmedError(String(e));
  }
}

async function publishFacebook(o: Outgoing): Promise<Outcome> {
  if (o.media?.kind === "video") {
    const { id } = await goLive(`${o.accountId}/videos`, o.token, { file_url: o.media.url, description: o.caption });
    return { state: "published", id, permalink: `https://www.facebook.com/${o.accountId}/videos/${id}` };
  }
  const made = o.media
    ? await goLive(`${o.accountId}/photos`, o.token, { url: o.media.url, caption: o.caption })
    : await goLive(`${o.accountId}/feed`, o.token, { message: o.caption });
  const id = made.post_id ?? made.id;
  return { state: "published", id, permalink: `https://www.facebook.com/${id}` };
}

async function publishInstagram(o: Outgoing, wait: (ms: number) => Promise<void>): Promise<Outcome> {
  if (!o.media) throw new ChannelError("Instagram posts need a picture or video.");
  const ref = o.ref ?? (await graph(`${o.accountId}/media`, o.token, o.media.kind === "video"
    ? { media_type: "REELS", video_url: o.media.url, caption: o.caption, share_to_feed: "true" }
    : { image_url: o.media.url, caption: o.caption }, "POST")).id as string;
  for (let i = 0; i < 6; i++) {
    const { status_code, status } = await graph(ref, o.token, { fields: "status_code,status" });
    if (status_code === "FINISHED") {
      const { id } = await goLive(`${o.accountId}/media_publish`, o.token, { creation_id: ref });
      const link = await graph(id, o.token, { fields: "permalink" }).catch(() => null);
      return { state: "published", id, permalink: link?.permalink ?? null };
    }
    if (status_code === "PUBLISHED") throw new UnconfirmedError("already published");
    if (status_code === "ERROR" || status_code === "EXPIRED") throw new ChannelError(`Instagram could not use this file. ${status ?? ""}`.trim());
    if (i < 5) await wait(5000);
  }
  return { state: "processing", ref };
}

export const publish = (o: Outgoing, wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))) =>
  o.platform === "instagram" ? publishInstagram(o, wait) : publishFacebook(o);

export interface Results { views?: number; reach?: number; likes?: number; comments?: number; shares?: number; saved?: number }

// deno-lint-ignore no-explicit-any
const insight = (data: any[], name: string): number | undefined => {
  const row = data?.find((m) => m.name === name);
  return row?.total_value?.value ?? row?.values?.[0]?.value;
};

/** Totals the network reports today. Anything it does not report is left out, never shown as zero. */
export async function readResults(platform: ChannelPlatform, id: string, token: string): Promise<Results> {
  let found: Results;
  if (platform === "instagram") {
    const names = ["views", "reach", "likes", "comments", "shares", "saved"] as const;
    const { data } = await graph(`${id}/insights`, token, { metric: names.join(",") });
    found = Object.fromEntries(names.map((n) => [n, insight(data, n)]));
  } else if (id.includes("_")) {
    const post = await graph(id, token, { fields: "shares,reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0)" });
    const views = await graph(`${id}/insights`, token, { metric: "post_media_view" }).catch(() => null);
    found = { likes: post.reactions?.summary?.total_count, comments: post.comments?.summary?.total_count, shares: post.shares?.count ?? 0, views: insight(views?.data, "post_media_view") };
  } else {
    const video = await graph(id, token, { fields: "views,likes.summary(true).limit(0),comments.summary(true).limit(0)" });
    found = { views: video.views, likes: video.likes?.summary?.total_count, comments: video.comments?.summary?.total_count };
  }
  return Object.fromEntries(Object.entries(found).filter(([, v]) => typeof v === "number"));
}
