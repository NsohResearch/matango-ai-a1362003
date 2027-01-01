import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { getDownloadUrl } from '@/lib/storage';
export default function SavedRecordingTracks({tracks}:{tracks:{name:string;path:string}[]}){
 const urls=useQuery({queryKey:['saved-recording-tracks',tracks],enabled:tracks.length>0,queryFn:()=>Promise.all(tracks.map(async(t,i)=>({...t,url:await getDownloadUrl('content-studio',t.path,`matango-track-${i+1}.${t.path.split('.').pop()}`)}))),staleTime:600000});
 if(!tracks.length)return null;
 return <section className="border rounded-xl p-5 bg-card space-y-3"><h2 className="font-semibold">Saved individual tracks</h2>{urls.isLoading?<p>Preparing private track downloads…</p>:urls.error?<p role="alert">Track downloads could not be prepared.</p>:urls.data?.map(t=><div key={t.path} className="flex items-center justify-between gap-2"><span className="text-sm">{t.name}</span>{t.url?<Button asChild variant="outline"><a href={t.url} download>Download saved {t.name.toLowerCase()}</a></Button>:<span className="text-xs text-destructive">Could not prepare download</span>}</div>)}</section>;
}
