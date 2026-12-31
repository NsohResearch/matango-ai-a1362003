import { useState } from "react";
import { Film, Link2, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useCreateAsset } from "@/hooks/useData";
import { uploadFile } from "@/lib/storage";
import { normalizeVideoLink, videoFileExtension } from "@/lib/video-asset";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const MAX_VIDEO_FILE_BYTES = 500 * 1024 * 1024;

function fileTitle(file: File): string {
  return file.name.replace(/\.[^.]+$/, "");
}

export default function AssetUploadDialog() {
  const { user } = useAuth();
  const createAsset = useCreateAsset();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"upload" | "link">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setTab("upload");
    setFile(null);
    setTitle("");
    setLinkUrl("");
    setError("");
    setSaving(false);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) reset();
  };

  const chooseFile = (selected: File | undefined) => {
    setError("");
    if (!selected) {
      setFile(null);
      return;
    }
    if (!selected.type.startsWith("video/")) {
      setFile(null);
      setError("Choose a video file such as MP4, WebM, or MOV.");
      return;
    }
    if (selected.size > MAX_VIDEO_FILE_BYTES) {
      setFile(null);
      setError("Choose a video smaller than 500 MB.");
      return;
    }
    setFile(selected);
    if (!title.trim()) setTitle(fileTitle(selected));
  };

  const handleSubmit = async () => {
    if (!user) {
      setError("Sign in to add videos to your Asset Gallery.");
      return;
    }
    setSaving(true);
    setError("");
    let uploadedPath = "";

    try {
      if (tab === "upload") {
        if (!file) throw new Error("Choose a video file first.");
        uploadedPath = `${user.id}/${crypto.randomUUID()}.${videoFileExtension(file.name)}`;
        const uploaded = await uploadFile("videos", uploadedPath, file, { contentType: file.type });
        if (uploaded.error) throw new Error(uploaded.error);
        try {
          await createAsset.mutateAsync({
            type: "video",
            url: uploadedPath,
            prompt: title.trim() || fileTitle(file),
            tags: ["video", "uploaded"],
            metadata: {
              source: "upload",
              storage_bucket: "videos",
              original_filename: file.name,
              file_size: file.size,
              mime_type: file.type,
            },
          });
        } catch (assetError) {
          await supabase.storage.from("videos").remove([uploadedPath]);
          throw assetError;
        }
      } else {
        const url = normalizeVideoLink(linkUrl);
        await createAsset.mutateAsync({
          type: "video",
          url,
          prompt: title.trim() || "Linked video",
          tags: ["video", "linked"],
          metadata: {
            source: "link",
            url_kind: url.startsWith("/") ? "internal" : "external",
          },
        });
      }
      toast.success("Video added to Asset Gallery");
      handleOpenChange(false);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "The video could not be added. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button><Upload className="mr-2 h-4 w-4" /> Upload / Link</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload or link a video</DialogTitle>
          <DialogDescription>Add a video from your computer or link an external or internal URL.</DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => { event.preventDefault(); void handleSubmit(); }} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="asset-video-title">Title <span className="font-normal text-muted-foreground">— optional</span></Label>
            <Input id="asset-video-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Product launch video" maxLength={160} />
          </div>

          <Tabs value={tab} onValueChange={(value) => { setTab(value as "upload" | "link"); setError(""); }}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="upload"><Upload className="mr-2 h-4 w-4" /> Upload</TabsTrigger>
              <TabsTrigger value="link"><Link2 className="mr-2 h-4 w-4" /> Link</TabsTrigger>
            </TabsList>
            <TabsContent value="upload" className="space-y-3 pt-4">
              <div className="space-y-2">
                <Label htmlFor="asset-video-file">Video file</Label>
                <Input
                  id="asset-video-file"
                  type="file"
                  accept="video/*"
                  disabled={saving}
                  onChange={(event) => chooseFile(event.target.files?.[0])}
                />
              </div>
              <div className="rounded-lg border border-dashed p-4 text-center">
                <Film className="mx-auto mb-2 h-7 w-7 text-muted-foreground" />
                <p className="text-sm font-medium">{file ? file.name : "Choose a video from your computer"}</p>
                <p className="mt-1 text-xs text-muted-foreground">MP4, WebM, MOV, and other video formats up to 500 MB.</p>
              </div>
            </TabsContent>
            <TabsContent value="link" className="space-y-2 pt-4">
              <Label htmlFor="asset-video-url">Video URL</Label>
              <Input
                id="asset-video-url"
                type="text"
                inputMode="url"
                value={linkUrl}
                onChange={(event) => setLinkUrl(event.target.value)}
                placeholder="https://example.com/video.mp4 or /videos/welcome.mp4"
              />
              <p className="text-xs text-muted-foreground">Use an HTTP(S) URL or an internal path starting with /. The linked host must allow access.</p>
            </TabsContent>
          </Tabs>

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving || (tab === "upload" ? !file : !linkUrl.trim())}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : tab === "upload" ? <Upload className="mr-2 h-4 w-4" /> : <Link2 className="mr-2 h-4 w-4" />}
              {saving ? "Adding video…" : tab === "upload" ? "Upload video" : "Add linked video"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
