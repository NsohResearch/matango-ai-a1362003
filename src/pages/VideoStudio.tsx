import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowLeft, FileText, Film, Image, Loader2, Mic, RotateCcw, Sparkles, Video } from "lucide-react";
import RepurposingStudio from "@/components/content/RepurposingStudio";
import ProcessingHistory from "@/components/content/ProcessingHistory";
import RecordingStudio from "@/components/content/RecordingStudio";
import DashboardLayout from "@/components/DashboardLayout";
import StepTransition from "@/components/system/StepTransition";
import AudioToVideo from "@/components/video/AudioToVideo";
import ImageToVideo from "@/components/video/ImageToVideo";
import RetakeWorkspace from "@/components/video/RetakeWorkspace";
import TextToVideo from "@/components/video/TextToVideo";
import VideoCard from "@/components/video/VideoCard";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useData";
import { useStudioVideos, type VideoJob } from "@/hooks/useVideoStudio";

const TOOLS = [
  { id: "text-to-video", icon: FileText, label: "Text to Video", desc: "Turn an idea, script or storyboard into a video", gradient: "from-primary/30 to-primary/5" },
  { id: "image-to-video", icon: Image, label: "Image to Video", desc: "Bring a still picture to life", gradient: "from-accent/30 to-accent/5" },
  { id: "audio-to-video", icon: Mic, label: "Audio to Video", desc: "Make a video from a voice or music recording", gradient: "from-primary/20 to-accent/10" },
  { id: "retake", icon: RotateCcw, label: "Retake / Edit Video", desc: "Change part of a video you made", gradient: "from-secondary to-muted" },
  { id: "my-videos", icon: Film, label: "My Videos", desc: "Browse and manage your videos", gradient: "from-muted to-secondary" },
] as const;

const VideoStudioPage = () => {
  const [params, setParams] = useSearchParams();
  const { subscription } = useAuth();
  const { data: profile } = useProfile();
  const { data: jobs = [], isLoading, error } = useStudioVideos();
  const [idea, setIdea] = useState("");
  const plan = profile?.plan || subscription.plan || "free";

  const scriptId = params.get("scriptId") ?? "";
  const influencerId = params.get("influencerId") ?? "";
  const view = params.get("view") ?? (scriptId ? "text-to-video" : "home");
  const expansion = view === "repurposing" || view === "recording" || view === "history";
  const tool = TOOLS.find((t) => t.id === view);

  const open = (next: string, extra: Record<string, string | null> = {}) => setParams((prev) => {
    const p = new URLSearchParams(prev);
    p.set("view", next);
    for (const [k, v] of Object.entries({ video: null, ...extra })) if (v) p.set(k, v); else p.delete(k);
    return p;
  });
  const showVideos = () => open("my-videos");
  const retake = (job: VideoJob) => open("retake", { video: job.id });

  return (
    <DashboardLayout>
      <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto">
        <nav aria-label="Content Studio sections" className="flex flex-wrap gap-2 mb-6">
          {[{id:"home",label:"Create videos"},{id:"repurposing",label:"Repurposing"},{id:"recording",label:"Recording Studio"},{id:"history",label:"Processing history"}].map(section => <button key={section.id} onClick={() => open(section.id, { project: null })} aria-current={(section.id === view || (section.id === "home" && !!tool)) ? "page" : undefined} className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium hover:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground">{section.label}</button>)}
        </nav>
        {expansion ? (view === "repurposing" ? <RepurposingStudio /> : view === "history" ? <ProcessingHistory /> : <RecordingStudio />) : !tool ? (
          <>
            <div className="relative rounded-2xl overflow-hidden mb-8">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/20 via-primary/5 to-accent/10" />
              <div className="relative px-4 sm:px-8 py-12 lg:py-16 text-center">
                <h1 className="font-display text-3xl lg:text-4xl font-bold mb-3">Content Studio</h1>
                <p className="text-muted-foreground text-sm lg:text-base mb-8 max-w-xl mx-auto">Create videos from ideas, pictures, and audio. Review finished content in Asset Library, then send approved content to Publish & Schedule.</p>
                <form onSubmit={(e) => { e.preventDefault(); open("text-to-video"); }} className="max-w-2xl mx-auto flex items-center gap-2 bg-card border border-border rounded-xl pl-4 pr-2 py-2 shadow-lg">
                  <Sparkles className="h-5 w-5 text-muted-foreground shrink-0" />
                  <input value={idea} onChange={(e) => setIdea(e.target.value)} maxLength={2000} aria-label="Describe your video" placeholder="Describe your video..." className="flex-1 min-w-0 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none py-2" />
                  <button type="submit" className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 shrink-0">Continue</button>
                </form>
              </div>
            </div>
            <h2 className="font-display text-lg font-semibold mb-4">Ways to make a video</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
              {TOOLS.map((t) => (
                <button key={t.id} onClick={() => open(t.id)} className="group relative rounded-xl overflow-hidden border border-border hover:border-primary/40 transition-all text-left">
                  <div className={`absolute inset-0 bg-gradient-to-br ${t.gradient} opacity-60 group-hover:opacity-100 transition-opacity`} />
                  <div className="relative p-6 flex flex-col gap-3 min-h-[140px]">
                    <t.icon className="h-8 w-8 text-foreground/80" />
                    <div>
                      <h3 className="font-semibold text-foreground">{t.label}</h3>
                      <p className="text-xs text-muted-foreground mt-1">{t.desc}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
            {jobs.length > 0 && (
              <>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-lg font-semibold">Recent videos</h2>
                  <button onClick={showVideos} className="text-xs text-primary hover:underline font-medium">View all →</button>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{jobs.slice(0, 3).map((j) => <VideoCard key={j.id} job={j} onRetake={retake} />)}</div>
              </>
            )}
          </>
        ) : (
          <>
            <div className="flex items-center gap-3 mb-6">
              <button aria-label="Back to Content Studio" onClick={() => open("home")} className="p-2 rounded-lg hover:bg-secondary transition-colors"><ArrowLeft className="h-5 w-5 text-muted-foreground" /></button>
              <tool.icon className="h-6 w-6 text-primary" />
              <h1 className="font-display text-2xl font-bold">{tool.label}</h1>
            </div>
            {view === "text-to-video" && <TextToVideo plan={plan} initialIdea={idea} scriptId={scriptId} influencerId={influencerId} onStarted={showVideos} />}
            {view === "image-to-video" && <ImageToVideo plan={plan} jobs={jobs} influencerId={influencerId} onRetake={retake} />}
            {view === "audio-to-video" && <AudioToVideo plan={plan} onStarted={showVideos} />}
            {view === "retake" && <RetakeWorkspace jobs={jobs} selected={params.get("video")} onSelect={(id) => open("retake", { video: id })} />}
            {view === "my-videos" && (
              error ? <p role="alert" className="text-sm text-destructive">Your videos could not be loaded. Refresh the page to try again.</p>
              : isLoading ? <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
              : jobs.length ? <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{jobs.map((j) => <VideoCard key={j.id} job={j} onRetake={retake} />)}</div>
              : (
                <div className="glass-card rounded-xl p-12 text-center">
                  <Video className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h2 className="font-display text-lg font-semibold mb-2">No videos yet</h2>
                  <p className="text-sm text-muted-foreground mb-4">Your finished videos appear here.</p>
                  <button onClick={() => open("text-to-video")} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90">Make a video</button>
                </div>
              )
            )}
          </>
        )}
        <StepTransition stepId={4} />
      </div>
    </DashboardLayout>
  );
};

export default VideoStudioPage;
