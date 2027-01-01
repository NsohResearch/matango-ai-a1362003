import { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp3OutputFormat, Mp4OutputFormat, Output } from 'mediabunny';
import { registerAacEncoder } from '@mediabunny/aac-encoder';
import { registerMp3Encoder } from '@mediabunny/mp3-encoder';
import { validClip } from '../../supabase/functions/_shared/contentPlan';
registerMp3Encoder();
registerAacEncoder();
export async function mediaDuration(blob:Blob) {
 const input=new Input({formats:ALL_FORMATS,source:new BlobSource(blob)});
 try {return await input.computeDuration();} finally {input.dispose();}
}
export async function extractAudio(blob:Blob,start:number,end:number,onProgress:(n:number)=>void) {
 const input=new Input({formats:ALL_FORMATS,source:new BlobSource(blob)});const target=new BufferTarget();
 try{
  const conversion=await Conversion.init({input,output:new Output({target,format:new Mp3OutputFormat()}),trim:{start,end},video:{discard:true},audio:{codec:'mp3',bitrate:64000,numberOfChannels:1,sampleRate:24000},copy:false});
  if(!conversion.isValid)throw new Error('This recording has no readable audio track. Add a transcript instead.');
  conversion.onProgress=onProgress;await conversion.execute();return new Blob([target.buffer!],{type:'audio/mpeg'});
 }finally{input.dispose();}
}
export async function brandedClip(blob:Blob,start:number,end:number,duration:number,frame:string,brand:string,accent:string,onProgress:(n:number)=>void) {
 if(!validClip(start,end,duration))throw new Error('Choose a clip within the video, up to 120 seconds.');
 if(!/^#[0-9a-fA-F]{6}$/.test(accent))throw new Error('Choose a six-digit brand color.');
 const [width,height]=frame==='vertical'?[720,1280]:frame==='square'?[720,720]:[1280,720];
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d')!;
 const input=new Input({formats:ALL_FORMATS,source:new BlobSource(blob)});const target=new BufferTarget();
 try{
  const conversion=await Conversion.init({input,output:new Output({format:new Mp4OutputFormat(),target}),trim:{start,end},tracks:'primary',video:{codec:'avc',width,height,fit:'contain',frameRate:30,forceTranscode:true,process:sample=>{
   ctx.fillStyle='#111111';ctx.fillRect(0,0,width,height);sample.draw(ctx,0,0,width,height);
   if(brand.trim()){ctx.fillStyle=accent;ctx.fillRect(0,height-72,width,72);ctx.fillStyle='#ffffff';ctx.font='bold 28px sans-serif';ctx.fillText(brand.slice(0,65),24,height-27,width-48);}
   return canvas;
  }},audio:{codec:'aac'},copy:false});
  if(!conversion.isValid||!conversion.utilizedTracks.some(t=>t.isVideoTrack()))throw new Error('This browser cannot export this clip. Try current Chrome or Edge.');
  if(conversion.discardedTracks.some(t=>t.track.isAudioTrack()))throw new Error('This browser could not preserve the clip audio. Try current Chrome or Edge.');
  conversion.onProgress=onProgress;await conversion.execute();return new Blob([target.buffer!],{type:'video/mp4'});
 }finally{input.dispose();}
}
export function downloadContent(blob:Blob,name:string) {
 const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}

/** Escapes all written content; only explicitly selected HTTP(S) video links are embedded. */
export function blogDocument(blog:{title:string;sections:{heading:string;text:string;start:number;asset_id?:string}[]},videos:Record<string,string>){
 const esc=(value:string)=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(blog.title)}</title></head><body><article style="max-width:760px;margin:40px auto;font:18px/1.7 system-ui"><h1>${esc(blog.title)}</h1>${blog.sections.map(s=>`<section><h2>${esc(s.heading)}</h2><p style="white-space:pre-wrap">${esc(s.text)}</p>${s.asset_id&&/^https?:\/\//.test(videos[s.asset_id]||'')?`<video controls playsinline style="width:100%" src="${esc(videos[s.asset_id])}"></video>`:`<p>Video source reference: ${s.start} seconds</p>`}</section>`).join('')}</article></body></html>`;
}
