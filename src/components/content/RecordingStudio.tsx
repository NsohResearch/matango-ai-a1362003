import { useEffect,useRef,useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Camera,Mic,Monitor,Loader2,Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select,SelectContent,SelectItem,SelectTrigger,SelectValue } from '@/components/ui/select';
import { useAuth } from '@/hooks/useAuth';
import { useContentAction } from '@/hooks/useContentStudio';
import { supabase } from '@/integrations/supabase/client';
import { downloadContent,mediaDuration } from '@/lib/content-media';
type Scene='camera'|'screen'|'split';
type Take={name:string;blob:Blob};
function mime(video:boolean){const types=video?['video/webm;codecs=vp8,opus','video/webm','video/mp4']:['audio/webm;codecs=opus','audio/webm','audio/mp4'];return types.find(t=>MediaRecorder.isTypeSupported(t))||'';}
export default function RecordingStudio(){
 const {user}=useAuth();const action=useContentAction();const [,setParams]=useSearchParams();const [title,setTitle]=useState('My recording');const [scene,setScene]=useState<Scene>('camera');const sceneRef=useRef<Scene>('camera');
 const [ready,setReady]=useState(false);const [recording,setRecording]=useState(false);const [preparing,setPreparing]=useState(false);const [seconds,setSeconds]=useState(0);const [error,setError]=useState('');const [takes,setTakes]=useState<Take[]>([]);const [playUrl,setPlayUrl]=useState('');const [resolution,setResolution]=useState('');const [hasScreen,setHasScreen]=useState(false);
 const camera=useRef<HTMLVideoElement>(null);const screen=useRef<HTMLVideoElement>(null);const canvas=useRef<HTMLCanvasElement>(null);
 const streams=useRef<MediaStream[]>([]);const screenStream=useRef<MediaStream|null>(null);const cameraStream=useRef<MediaStream|null>(null);const audio=useRef<AudioContext|null>(null);const mixed=useRef<MediaStream|null>(null);const mixDestination=useRef<MediaStreamAudioDestinationNode|null>(null);const frame=useRef(0);const recorders=useRef<MediaRecorder[]>([]);const stopPromises=useRef<Promise<Take>[]>([]);const saved=useRef<string|null>(null);
 const stopDevices=()=>{streams.current.forEach(s=>s.getTracks().forEach(t=>t.stop()));streams.current=[];cancelAnimationFrame(frame.current);void audio.current?.close();audio.current=null;setReady(false);setHasScreen(false);};
 useEffect(()=>()=>{recorders.current.forEach(r=>{if(r.state!=='inactive')r.stop();});streams.current.forEach(s=>s.getTracks().forEach(t=>t.stop()));cancelAnimationFrame(frame.current);void audio.current?.close();},[]);
 useEffect(()=>{if(!takes[0])return;const url=URL.createObjectURL(takes[0].blob);setPlayUrl(url);return()=>URL.revokeObjectURL(url);},[takes]);
 useEffect(()=>{if(!recording)return;const timer=setInterval(()=>setSeconds(s=>s+1),1000);return()=>clearInterval(timer);},[recording]);
 useEffect(()=>{if(recording&&seconds>=3600)void stop();},[seconds]);
 const draw=()=>{
  const ctx=canvas.current?.getContext('2d');if(!ctx||!canvas.current)return;const w=1280,h=720;ctx.fillStyle='#111';ctx.fillRect(0,0,w,h);
  const place=(v:HTMLVideoElement|null,x:number,y:number,width:number,height:number)=>{if(!v?.videoWidth)return;const scale=Math.min(width/v.videoWidth,height/v.videoHeight);const dw=v.videoWidth*scale,dh=v.videoHeight*scale;ctx.drawImage(v,x+(width-dw)/2,y+(height-dh)/2,dw,dh);};
  if(sceneRef.current==='split'){place(screen.current,0,0,900,h);place(camera.current,900,0,380,h);}else place(sceneRef.current==='screen'?screen.current:camera.current,0,0,w,h);
  frame.current=requestAnimationFrame(draw);
 };
 const setup=async()=>{
  setPreparing(true);setError('');try{
   if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined')throw new Error('Recording is unavailable in this browser. Try Chrome or Edge.');
   stopDevices();const cam=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30}},audio:{echoCancellation:true,noiseSuppression:true}});streams.current.push(cam);cameraStream.current=cam;
   camera.current!.srcObject=cam;await camera.current!.play();const settings=cam.getVideoTracks()[0].getSettings();setResolution(`${settings.width} × ${settings.height}`);
   audio.current=new AudioContext();await audio.current.resume();const dest=audio.current.createMediaStreamDestination();mixDestination.current=dest;audio.current.createMediaStreamSource(new MediaStream(cam.getAudioTracks())).connect(dest);mixed.current=dest.stream;
   setReady(true);draw();
  }catch(e){stopDevices();setError(e instanceof Error?e.message:'Camera and microphone could not be opened.');}finally{setPreparing(false);}
 };
 const addScreen=async()=>{
  setError('');try{
   const display=await navigator.mediaDevices.getDisplayMedia({video:{width:{ideal:1920},height:{ideal:1080}},audio:true});streams.current.push(display);screenStream.current=display;screen.current!.srcObject=display;await screen.current!.play();setHasScreen(true);
   if(display.getAudioTracks().length&&audio.current&&mixDestination.current)audio.current.createMediaStreamSource(new MediaStream(display.getAudioTracks())).connect(mixDestination.current);
   display.getVideoTracks()[0].addEventListener('ended',()=>{setHasScreen(false);setScene('camera');sceneRef.current='camera';});
  }catch(e){setError(e instanceof Error?e.message:'Screen sharing was cancelled.');}
 };
 const start=()=>{
  setError('');setTakes([]);saved.current=null;setSeconds(0);
  try{
   const master=canvas.current!.captureStream(30);mixed.current?.getAudioTracks().forEach(t=>master.addTrack(t));streams.current.push(master);
   const sources:[string,MediaStream][]=[['Master recording',master],['Camera track',new MediaStream(cameraStream.current!.getVideoTracks())],['Microphone track',new MediaStream(cameraStream.current!.getAudioTracks())]];
   if(screenStream.current?.active)sources.push(['Screen track',screenStream.current]);
   recorders.current=[];stopPromises.current=sources.map(([name,stream])=>new Promise<Take>((resolve,reject)=>{
    const type=mime(stream.getVideoTracks().length>0);const recorder=new MediaRecorder(stream,{...(type?{mimeType:type}:{}),videoBitsPerSecond:5000000,audioBitsPerSecond:128000});const chunks:Blob[]=[];recorders.current.push(recorder);
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onerror=()=>{setError('Recording was interrupted. Stop to recover any completed tracks.');reject(new Error('Recording interrupted.'));};recorder.onstop=()=>resolve({name,blob:new Blob(chunks,{type:recorder.mimeType})});recorder.start(1000);
   }));setRecording(true);
  }catch(e){recorders.current.forEach(r=>{if(r.state!=='inactive')r.stop();});setError(e instanceof Error?e.message:'Recording could not start.');}
 };
 const stop=async()=>{
  setRecording(false);setPreparing(true);try{recorders.current.forEach(r=>{if(r.state!=='inactive')r.stop();});const results=await Promise.all(stopPromises.current);if(results[0].blob.size<1024)throw new Error('This take is empty. Record a longer take.');setTakes(results);}catch(e){setError(e instanceof Error?e.message:'The take could not be recovered.');}finally{stopDevices();setPreparing(false);}
 };
 const save=async()=>{
  if(saved.current){open(saved.current);return;}setPreparing(true);setError('');const paths:string[]=[];
  try{
   const tracks=[];for(const take of takes){const path=`${user!.id}/${crypto.randomUUID()}.${take.blob.type.includes('mp4')?'mp4':'webm'}`;const r=await supabase.storage.from('content-studio').upload(path,take.blob,{contentType:take.blob.type});if(r.error)throw r.error;paths.push(path);tracks.push({name:take.name,path});}
   const duration=await mediaDuration(takes[0].blob);const p=await action.mutateAsync({action:'create',title,source_path:paths[0],duration,recording_tracks:tracks});saved.current=p.id;open(p.id);
  }catch(e){if(paths.length)await supabase.storage.from('content-studio').remove(paths);setError(e instanceof Error?e.message:'The recording could not be saved. Download your tracks to keep a copy.');}finally{setPreparing(false);}
 };
 const open=(id:string)=>setParams(prev=>{const p=new URLSearchParams(prev);p.set('view','repurposing');p.set('project',id);return p;});
 return <div className="space-y-5">
  <header><h1 className="text-2xl font-display font-bold">Recording Studio</h1><p className="mt-1 text-muted-foreground">Record podcasts, presentations, and interviews on this device. Switch scenes live, keep separate tracks, then repurpose your take.</p></header>
  {error&&<p role="alert" className="border border-destructive rounded-xl p-3 text-sm text-destructive">{error}</p>}
  <section className="border rounded-xl bg-card p-5 space-y-4">
   <Label htmlFor="recording-title">Recording title</Label><Input id="recording-title" maxLength={160} value={title} onChange={e=>setTitle(e.target.value)} disabled={recording}/>
   <p className="text-sm text-muted-foreground">720p master, with camera resolution depending on your device. Separate camera, microphone, and optional screen tracks. Remote guest rooms and live webinar broadcasting are not included.</p>
   <div className="flex flex-wrap gap-2"><Button onClick={setup} disabled={preparing||recording||ready}><Camera className="mr-2 h-4 w-4"/>Enable camera & microphone</Button><Button variant="outline" onClick={addScreen} disabled={!ready||recording||hasScreen}><Monitor className="mr-2 h-4 w-4"/>Add screen sharing</Button></div>
   <video ref={camera} muted playsInline className="hidden"/><video ref={screen} muted playsInline className="hidden"/>
   <canvas ref={canvas} width={1280} height={720} className="w-full aspect-video rounded-lg bg-muted" aria-label="Recording scene preview"/>
   <div className="flex flex-wrap gap-3 items-center"><Select value={scene} onValueChange={v=>{setScene(v as Scene);sceneRef.current=v as Scene;}}><SelectTrigger className="w-56" aria-label="Recording scene"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="camera">Camera</SelectItem><SelectItem value="screen" disabled={!hasScreen}>Screen</SelectItem><SelectItem value="split" disabled={!hasScreen}>Screen + camera</SelectItem></SelectContent></Select>{ready&&<span className="text-xs text-muted-foreground">Camera: {resolution}</span>}{recording?<Button variant="destructive" onClick={stop}><Square className="mr-2 h-4 w-4"/>Stop recording</Button>:<Button onClick={start} disabled={!ready||preparing}><Mic className="mr-2 h-4 w-4"/>Start recording</Button>}</div>
   {recording&&<p role="status">Recording locally · {Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')} · Up to 60 minutes. Keep this page open.</p>}
   {preparing&&<p role="status" className="flex gap-2"><Loader2 className="h-4 w-4 animate-spin"/>Preparing recording…</p>}
   <p className="text-xs text-muted-foreground">Takes remain on this page until saved or downloaded. Closing or refreshing loses unsaved takes. The master combines your microphone with shared-screen audio when available. Screen audio availability depends on the browser and what you share.</p>
  </section>
  {!!takes.length&&<section className="border rounded-xl bg-card p-5 space-y-4"><h2 className="font-semibold">Review your take</h2><video src={playUrl} controls playsInline aria-label="Recorded take preview" className="w-full rounded-lg max-h-96"/><div className="space-y-2">{takes.map((t,i)=><div key={t.name} className="flex justify-between gap-3 items-center"><span className="text-sm">{t.name} · {(t.blob.size/1024/1024).toFixed(1)} MB</span><Button variant="outline" onClick={()=>downloadContent(t.blob,`matango-track-${i+1}.${t.blob.type.includes('mp4')?'mp4':'webm'}`)}>Download {t.name.toLowerCase()}</Button></div>)}</div><Button onClick={save} disabled={preparing||!title.trim()}>Save take & repurpose</Button><p className="text-xs text-muted-foreground">Saves the master and individual tracks privately to Lovable Cloud. You can trim and brand the master in Repurposing Studio.</p></section>}
 </div>;
}
