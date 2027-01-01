import { describe,expect,it } from 'vitest';
import { CONTENT_PRICES,validClip,validSegments,campaignUrl,hasStudioContent,coveredByTranscript } from '../../supabase/functions/_shared/contentPlan';
describe('Content Studio boundaries',()=>{
 it('only suggests clips covered by supplied speech',()=>{expect(coveredByTranscript(0,10,[{start:0,end:5,text:'One'},{start:5,end:10,text:'Two'}])).toBe(true);expect(coveredByTranscript(0,10,[{start:0,end:5,text:'One'},{start:7,end:10,text:'Two'}])).toBe(false);expect(coveredByTranscript(10,20,[{start:0,end:10,text:'One'}])).toBe(false);});
 it('recognizes recorded and repurposed projects as studio content in The System',()=>{expect(hasStudioContent(0,0)).toBe(false);expect(hasStudioContent(0,1)).toBe(true);expect(hasStudioContent(1,0)).toBe(true);});
 it('keeps clips within their source video',()=>{expect(validClip(10,31,30)).toBe(false);expect(validClip(10,30,30)).toBe(true);expect(validClip(-1,20,30)).toBe(false);});
 it('caps edited clips at two minutes',()=>{expect(validClip(0,120,300)).toBe(true);expect(validClip(0,121,300)).toBe(false);});
 it('refuses empty and invalid transcript ranges',()=>{expect(validSegments([],30)).toBe(false);expect(validSegments([{start:20,end:10,text:'Speech'}],30)).toBe(false);expect(validSegments([{start:0,end:40,text:'Speech'}],30)).toBe(false);expect(validSegments([{start:0,end:30,text:'Speech'}],30)).toBe(true);});
 it('puts campaign source and medium on tracking links without losing existing parameters',()=>{const u=new URL(campaignUrl('https://example.com/book?offer=roof','campaign-1','facebook'));expect(u.searchParams.get('offer')).toBe('roof');expect(u.searchParams.get('utm_campaign')).toBe('campaign-1');expect(u.searchParams.get('utm_source')).toBe('facebook');expect(u.searchParams.get('utm_medium')).toBe('social');expect(()=>campaignUrl('javascript:alert(1)','x','y')).toThrow();});
 it('uses the same declared action prices',()=>{expect(CONTENT_PRICES).toEqual({transcribe:10,repurpose:20,search:1,demand:15});});
});
