export const CONTENT_PRICES = { transcribe: 10, repurpose: 20, search: 1, demand: 15 } as const;
export const MAX_SOURCE_SECONDS = 3600;
export const TRANSCRIPT_CHUNK_SECONDS = 600;
export interface TranscriptSegment { start: number; end: number; text: string }
export interface ContentClip { title: string; start: number; end: number; caption: string }
export interface ContentOutputs {
 clips: ContentClip[];
 blog: { title: string; sections: { heading: string; text: string; start: number; asset_id?: string }[] };
 social: { platform: string; text: string }[];
 voice: string;
}
export function validClip(start: number,end: number,duration: number) { return Number.isFinite(start) && Number.isFinite(end) && start>=0 && end>start && end<=duration+0.05 && end-start<=120; }
export function validSegments(segments: TranscriptSegment[],duration: number) { return segments.length>0 && segments.every(s=>Number.isFinite(s.start)&&Number.isFinite(s.end)&&s.start>=0&&s.end>s.start&&s.end<=duration+0.05&&s.text.trim().length>0); }
export function campaignUrl(url: string,campaign: string,source: string,medium='social') {
 const u=new URL(url); if (!['http:','https:'].includes(u.protocol)) throw new Error('Use an HTTP(S) landing page.');
 u.searchParams.set('utm_source',source); u.searchParams.set('utm_medium',medium); u.searchParams.set('utm_campaign',campaign); return u.toString();
}

export function hasStudioContent(videoCount:number,projectCount:number){return videoCount>0||projectCount>0;}

export function coveredByTranscript(start:number,end:number,segments:TranscriptSegment[]){
 let covered=start;for(const s of [...segments].sort((a,b)=>a.start-b.start)){if(s.end<=covered)continue;if(s.start>covered+0.05)return false;covered=Math.max(covered,s.end);if(covered>=end-0.05)return true;}return false;
}
