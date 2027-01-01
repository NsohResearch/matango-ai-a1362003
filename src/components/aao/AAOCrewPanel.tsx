import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  Clock3,
  ExternalLink,
  FileJson,
  Film,
  Loader2,
  Play,
  Save,
  ShieldAlert,
  Trash2,
  Workflow,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";
import { useAuth } from "@/hooks/useAuth";
import { useBrandBrains, useUserRoles, useVideoScripts } from "@/hooks/useData";
import { canAccess } from "@/lib/rbac";
import {
  buildAAOCrewWorkflow,
  getAAOCrewReferenceImage,
  AAOCREW_INSTALL_URL,
  MUSE_AI_URL,
  aaoCrewAspectRatios,
  aaoCrewFileName,
  parseMatangoScenes,
  summarizeAAOCrewReturn,
  type AAOCrewAspectRatio,
  type AAOCrewFile,
  type AAOCrewRecipe,
  type AAOCrewReferenceImage,
  type AAOCrewReturnSummary,
} from "@/lib/aaocrew";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

const MAX_RETURN_FILE_BYTES = 250 * 1024 * 1024;
const MAX_REFERENCE_FILE_BYTES = 12 * 1024 * 1024;
const MAX_REFERENCE_DIMENSION = 1024;

type WorkflowRow = Database["public"]["Tables"]["museflow_workflows"]["Row"];

interface Notice {
  type: "success" | "error" | "info";
  text: string;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

async function prepareReferenceImage(file: File): Promise<AAOCrewReferenceImage> {
  if (!file.type.startsWith("image/")) throw new Error("Choose a PNG, JPEG, or WebP image.");
  if (file.size > MAX_REFERENCE_FILE_BYTES) throw new Error("Choose a reference image smaller than 12 MB.");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_REFERENCE_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("This browser could not prepare the reference image.");
  }
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return { name: file.name, dataUrl: canvas.toDataURL("image/jpeg", 0.86) };
}

function workflowDefinition(row: WorkflowRow): AAOCrewFile {
  const definition = row.definition as unknown as AAOCrewFile;
  summarizeAAOCrewReturn(definition);
  return definition;
}

function resultSummary(value: Json): Partial<AAOCrewReturnSummary> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as unknown as Partial<AAOCrewReturnSummary>;
}

function statusBadge(status: string) {
  if (status === "returned") return <Badge className="gap-1"><CheckCircle2 className="h-3 w-3" /> Returned</Badge>;
  if (status === "exported") return <Badge variant="secondary" className="gap-1"><ArrowUpFromLine className="h-3 w-3" /> Handed off</Badge>;
  return <Badge variant="outline" className="gap-1"><Clock3 className="h-3 w-3" /> Draft</Badge>;
}

export default function AAOCrewPanel() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const { data: scripts = [], isLoading: scriptsLoading, error: scriptsError } = useVideoScripts();
  const { data: brands = [] } = useBrandBrains();
  const { data: roles, isLoading: rolesLoading } = useUserRoles();
  const canEdit = !rolesLoading && canAccess(roles, { minRole: "user" });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const importTargetRef = useRef<string | null>(null);

  const [scriptId, setScriptId] = useState(searchParams.get("scriptId") || "");
  const [brandId, setBrandId] = useState(searchParams.get("brandId") || "");
  const [title, setTitle] = useState("");
  const [aspectRatio, setAspectRatio] = useState<AAOCrewAspectRatio>("9:16");
  const [styleLock, setStyleLock] = useState("Cinematic, realistic commercial footage with consistent lighting and color.");
  const [characterName, setCharacterName] = useState("");
  const [characterAliases, setCharacterAliases] = useState("");
  const [characterLock, setCharacterLock] = useState("");
  const [referenceImage, setReferenceImage] = useState<AAOCrewReferenceImage | null>(null);
  const [referencePending, setReferencePending] = useState(false);
  const [setLock, setSetLock] = useState("");
  const [negativePrompt, setNegativePrompt] = useState("blurry, low quality, distorted anatomy, extra fingers, warped objects, unreadable text, watermark");
  const [activeWorkflow, setActiveWorkflow] = useState<WorkflowRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WorkflowRow | null>(null);
  const [notice, setNotice] = useState<Notice>({ type: "info", text: "Choose a script, save the handoff, then download it for the 26Flow extension." });

  const workflowsQuery = useQuery({
    queryKey: ["museflow-workflows", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("museflow_workflows")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data || [];
    },
  });

  const selectedScript = scripts.find((script) => script.id === scriptId);
  const selectedBrand = brands.find((brand) => brand.id === brandId);
  const scenes = useMemo(() => parseMatangoScenes(selectedScript?.scenes), [selectedScript?.scenes]);

  const invalidateWorkflows = () => queryClient.invalidateQueries({ queryKey: ["museflow-workflows", user?.id] });

  const logActivity = async (action: string, description: string, workflowId: string) => {
    if (!user) return;
    const { error } = await supabase.from("aao_activity_log").insert({
      user_id: user.id,
      aao_type: "visual",
      action,
      description,
      metadata: { workflow_id: workflowId, provider: "AAOCrew" },
      status: "completed",
      completed_at: new Date().toISOString(),
    });
    if (error) console.error("AAOCrew activity could not be recorded", error);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Sign in to save a workflow.");
      const recipe: AAOCrewRecipe = {
        title,
        aspectRatio,
        styleLock,
        characterName,
        characterAliases: characterAliases.split(",").map((alias) => alias.trim()).filter(Boolean),
        characterLock,
        setLock,
        negativePrompt,
        referenceImage,
        scenes,
      };
      const definition = buildAAOCrewWorkflow(recipe);
      const { data, error } = await supabase.from("museflow_workflows").insert({
        user_id: user.id,
        org_id: selectedBrand?.org_id || null,
        brand_id: brandId || null,
        script_id: scriptId || null,
        title: title.trim(),
        aspect_ratio: aspectRatio,
        scene_count: scenes.length,
        status: "draft",
        definition: definition as unknown as Json,
      }).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: (workflow) => {
      setActiveWorkflow(workflow);
      setNotice({ type: "success", text: "Workflow saved. Download the file and import it into the 26Flow extension to start generation." });
      invalidateWorkflows();
      void logActivity("museflow.saved", `Saved AAOCrew handoff: ${workflow.title}`, workflow.id);
    },
    onError: (error) => {
      console.error("AAOCrew save failed", error);
      setNotice({ type: "error", text: "The workflow could not be saved. Check your access and try again." });
    },
  });

  const exportMutation = useMutation({
    mutationFn: async (workflow: WorkflowRow) => {
      const exportedAt = new Date().toISOString();
      const { error } = await supabase.from("museflow_workflows")
        .update({ status: "exported", exported_at: exportedAt })
        .eq("id", workflow.id).eq("user_id", user!.id);
      if (error) throw error;
      return workflow;
    },
    onSuccess: (workflow) => {
      invalidateWorkflows();
      void logActivity("museflow.exported", `Downloaded AAOCrew handoff: ${workflow.title}`, workflow.id);
    },
    onError: (error) => console.error("AAOCrew export status failed", error),
  });

  const returnMutation = useMutation({
    mutationFn: async ({ workflow, summary }: { workflow: WorkflowRow; summary: AAOCrewReturnSummary }) => {
      const { error } = await supabase.from("museflow_workflows").update({
        status: "returned",
        returned_at: new Date().toISOString(),
        result_summary: summary as unknown as Json,
      }).eq("id", workflow.id).eq("user_id", user!.id);
      if (error) throw error;
      return { workflow, summary };
    },
    onSuccess: ({ workflow, summary }) => {
      setNotice({ type: "success", text: `Return checked: ${summary.generatedVideos} videos and ${summary.generatedImages} images contain generated media.` });
      invalidateWorkflows();
      void logActivity("museflow.returned", `Checked returned AAOCrew workflow: ${workflow.title}`, workflow.id);
    },
    onError: (error) => {
      console.error("AAOCrew return update failed", error);
      setNotice({ type: "error", text: "The return file was valid, but its status could not be saved. Try again." });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (workflow: WorkflowRow) => {
      const { error } = await supabase.from("museflow_workflows").delete().eq("id", workflow.id).eq("user_id", user!.id);
      if (error) throw error;
      return workflow;
    },
    onSuccess: (workflow) => {
      if (activeWorkflow?.id === workflow.id) setActiveWorkflow(null);
      setDeleteTarget(null);
      setNotice({ type: "success", text: "The saved handoff was deleted. Files already downloaded to your device are unchanged." });
      invalidateWorkflows();
      void logActivity("museflow.deleted", `Deleted AAOCrew handoff: ${workflow.title}`, workflow.id);
    },
    onError: (error) => {
      console.error("AAOCrew delete failed", error);
      toast.error("The saved handoff could not be deleted.");
    },
  });

  const clearActive = () => setActiveWorkflow(null);

  const chooseScript = (value: string) => {
    setScriptId(value);
    const script = scripts.find((item) => item.id === value);
    setTitle(script?.title ? `${script.title} — AAOCrew` : "");
    clearActive();
  };

  const loadWorkflow = (workflow: WorkflowRow) => {
    const definition = workflowDefinition(workflow);
    const settings = definition.workflow.settings.matango;
    setTitle(workflow.title);
    setScriptId(workflow.script_id || "");
    setBrandId(workflow.brand_id || "");
    setAspectRatio(aaoCrewAspectRatios.includes(workflow.aspect_ratio as AAOCrewAspectRatio) ? workflow.aspect_ratio as AAOCrewAspectRatio : "9:16");
    setStyleLock(settings.styleLock);
    setCharacterName(settings.characterName || "");
    setCharacterAliases((settings.characterAliases || []).join(", "));
    setCharacterLock(settings.characterLock);
    setReferenceImage(getAAOCrewReferenceImage(definition));
    setSetLock(settings.setLock);
    setNegativePrompt(settings.negativePrompt);
    setActiveWorkflow(workflow);
    setNotice({ type: "info", text: `Loaded “${workflow.title}”. Its saved file is ready to download.` });
  };

  const downloadWorkflow = (workflow: WorkflowRow) => {
    try {
      const definition = workflowDefinition(workflow);
      const blob = new Blob([JSON.stringify(definition)], { type: "application/json;charset=utf-8" });
      downloadBlob(blob, aaoCrewFileName(workflow.title));
      setNotice({ type: "success", text: "Download started. In the 26Flow extension, choose Import workflow and select this JSON file." });
      if (canEdit && workflow.user_id === user?.id) exportMutation.mutate(workflow);
    } catch {
      setNotice({ type: "error", text: "This saved definition is not a valid AAOCrew file and cannot be downloaded." });
    }
  };

  const startReturnImport = (workflow: WorkflowRow) => {
    importTargetRef.current = workflow.id;
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  };

  const handleReferenceFile = async (file: File | undefined) => {
    if (!file) return;
    clearActive();
    setReferencePending(true);
    try {
      const prepared = await prepareReferenceImage(file);
      setReferenceImage(prepared);
      setNotice({ type: "success", text: `${file.name} will be embedded as the shared character reference.` });
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "The reference image could not be prepared." });
    } finally {
      setReferencePending(false);
    }
  };

  const handleReturnFile = async (file: File | undefined) => {
    const workflow = workflowsQuery.data?.find((item) => item.id === importTargetRef.current);
    importTargetRef.current = null;
    if (!file || !workflow) return;
    if (file.size > MAX_RETURN_FILE_BYTES) {
      setNotice({ type: "error", text: "The return file is over 250 MB. Remove embedded media in the 26Flow extension, save a lighter workflow, and try again." });
      return;
    }
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const summary = summarizeAAOCrewReturn(parsed);
      returnMutation.mutate({ workflow, summary });
    } catch (error) {
      const message = error instanceof Error ? error.message : "The return file could not be read.";
      setNotice({ type: "error", text: message });
    }
  };

  return (
    <div className="space-y-6">
      <Alert>
        <Workflow className="h-4 w-4" />
        <AlertTitle>AAOCrew workflow handoff</AlertTitle>
        <AlertDescription>
          Matango prepares and tracks the workflow. Muse.ai cannot run inside another website, so open it in its own browser tab or window and sign in. Generation starts only after you import the file into the 26Flow extension and run it there.
        </AlertDescription>
      </Alert>

      {!rolesLoading && !canEdit && (
        <Alert>
          <ShieldAlert className="h-4 w-4" />
          <AlertTitle>Read-only access</AlertTitle>
          <AlertDescription>You can view and download workflows. Contact your administrator to create, change, or delete them.</AlertDescription>
        </Alert>
      )}

      <div aria-live="polite">
        <Alert variant={notice.type === "error" ? "destructive" : "default"}>
          {notice.type === "success" ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          <AlertDescription>{notice.text}</AlertDescription>
        </Alert>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.45fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Prepare a content workflow</CardTitle>
            <CardDescription>Turn a scene-ready script into connected image and video nodes.</CardDescription>
          </CardHeader>
          <CardContent>
            <fieldset disabled={!canEdit || saveMutation.isPending || referencePending} className="space-y-5 disabled:opacity-70">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="museflow-script">Source script</Label>
                  <Select value={scriptId} onValueChange={chooseScript}>
                    <SelectTrigger id="museflow-script"><SelectValue placeholder={scriptsLoading ? "Loading scripts…" : "Select a script"} /></SelectTrigger>
                    <SelectContent>
                      {scripts.map((script) => <SelectItem key={script.id} value={script.id}>{script.title || "Untitled script"}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  {selectedScript && scenes.length === 0 && <p className="text-sm text-destructive">This script has no scenes with visual directions.</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="museflow-brand">Brand Brain <span className="font-normal text-muted-foreground">— optional</span></Label>
                  <Select value={brandId || "none"} onValueChange={(value) => { setBrandId(value === "none" ? "" : value); clearActive(); }}>
                    <SelectTrigger id="museflow-brand"><SelectValue placeholder="No brand selected" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No brand selected</SelectItem>
                      {brands.map((brand) => <SelectItem key={brand.id} value={brand.id}>{brand.brand_name || "Untitled brand"}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-[1fr_180px]">
                <div className="space-y-2">
                  <Label htmlFor="museflow-title">Workflow name</Label>
                  <Input id="museflow-title" value={title} maxLength={160} onChange={(event) => { setTitle(event.target.value); clearActive(); }} placeholder="Roof inspection campaign" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="museflow-ratio">Aspect ratio</Label>
                  <Select value={aspectRatio} onValueChange={(value) => { setAspectRatio(value as AAOCrewAspectRatio); clearActive(); }}>
                    <SelectTrigger id="museflow-ratio"><SelectValue /></SelectTrigger>
                    <SelectContent>{aaoCrewAspectRatios.map((ratio) => <SelectItem key={ratio} value={ratio}>{ratio}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="museflow-character-name">Main character name</Label>
                  <Input id="museflow-character-name" value={characterName} onChange={(event) => { setCharacterName(event.target.value); clearActive(); }} placeholder="Dr. J" />
                  <p className="text-xs text-muted-foreground">Use one canonical name for the same person in every scene.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="museflow-character-aliases">Replace other names <span className="font-normal text-muted-foreground">— optional</span></Label>
                  <Input id="museflow-character-aliases" value={characterAliases} onChange={(event) => { setCharacterAliases(event.target.value); clearActive(); }} placeholder="Marcus, Dr J" />
                  <p className="text-xs text-muted-foreground">Comma-separated aliases replaced with the main character name.</p>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="museflow-character">Character lock <span className="font-normal text-muted-foreground">— optional</span></Label>
                  <Textarea id="museflow-character" rows={3} value={characterLock} onChange={(event) => { setCharacterLock(event.target.value); clearActive(); }} placeholder="Appearance, clothing, and identifying details that must stay consistent" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="museflow-setting">Setting lock <span className="font-normal text-muted-foreground">— optional</span></Label>
                  <Textarea id="museflow-setting" rows={3} value={setLock} onChange={(event) => { setSetLock(event.target.value); clearActive(); }} placeholder="Location, fixed props, layout, and background details" />
                </div>
              </div>

              <div className="space-y-3 rounded-lg border p-4">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="museflow-reference">Character reference image</Label>
                  <Badge variant="secondary">Recommended</Badge>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">Upload one clear image of the person. Matango embeds it in the handoff and connects it to every image and video scene.</p>
                <Input id="museflow-reference" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void handleReferenceFile(event.target.files?.[0])} />
                {referencePending && <p className="text-sm text-muted-foreground">Preparing reference image…</p>}
                {referenceImage && (
                  <div className="flex items-center gap-3 rounded-md bg-muted/30 p-3">
                    <img src={referenceImage.dataUrl} alt="Character reference preview" className="h-16 w-16 rounded-md object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{referenceImage.name}</p>
                      <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={() => { setReferenceImage(null); clearActive(); }}>Remove reference</Button>
                    </div>
                  </div>
                )}
                {!referenceImage && (characterName.trim() || characterLock.trim()) && <p className="text-xs text-muted-foreground">Without a reference image, Muse.ai may not keep the same person visually consistent across scenes.</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="museflow-style">Style lock</Label>
                <Textarea id="museflow-style" rows={2} value={styleLock} onChange={(event) => { setStyleLock(event.target.value); clearActive(); }} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="museflow-negative">Negative prompt</Label>
                <Textarea id="museflow-negative" rows={2} value={negativePrompt} onChange={(event) => { setNegativePrompt(event.target.value); clearActive(); }} />
              </div>

              {scenes.length > 0 && (
                <div className="rounded-lg border bg-muted/20 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Scene preview</h3>
                    <Badge variant="secondary">{scenes.length} scenes · {scenes.length * 2} generation nodes</Badge>
                  </div>
                  <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                    {scenes.map((scene, index) => (
                      <div key={`${scene.scene_number || index + 1}-${index}`} className="rounded-md border bg-card p-3">
                        <div className="mb-1 flex items-center gap-2 text-xs font-medium">
                          <Film className="h-3.5 w-3.5 text-primary" /> Scene {scene.scene_number || index + 1}
                          <span className="text-muted-foreground">{scene.duration_seconds || scene.duration || 5}s requested</span>
                        </div>
                        <p className="line-clamp-2 text-sm text-muted-foreground">{scene.visual_direction || scene.video_prompt || scene.image_prompt}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {!scriptsLoading && scripts.length === 0 && (
                <div className="rounded-lg border border-dashed p-6 text-center">
                  <p className="mb-3 text-sm text-muted-foreground">Create a scene-ready script before preparing a AAOCrew handoff.</p>
                  <Button asChild variant="outline"><Link to="/video-scripts">Create a script</Link></Button>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-3 border-t pt-4">
                {activeWorkflow && <Button type="button" variant="outline" onClick={() => downloadWorkflow(activeWorkflow)}><ArrowDownToLine className="mr-2 h-4 w-4" /> Download saved file</Button>}
                <Button type="button" disabled={!title.trim() || !scriptId || scenes.length === 0 || referencePending} onClick={() => saveMutation.mutate()}>
                  {saveMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                  Save workflow
                </Button>
              </div>
            </fieldset>
            {scriptsError && <p className="mt-4 text-sm text-destructive">Scripts could not be loaded. Refresh the page and try again.</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Run the handoff</CardTitle>
            <CardDescription>Four steps connect Matango’s preparation to the 26Flow extension’s browser-based generation.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {[
              ["1", "Save and download", "Matango writes a reusable 26Flow JSON file with scenes, prompts, references, and timeline order."],
              ["2", "Import into the 26Flow extension", "Open the extension, choose Import workflow, and select the downloaded file."],
              ["3", "Run in Muse.ai", "Keep the signed-in Muse.ai chat open in its own tab or window. Review the generation order, then run the selected nodes."],
              ["4", "Bring back the result", "Use Save workflow in the 26Flow extension, then Check return here to record generated asset counts."],
            ].map(([number, heading, body]) => (
              <div key={number} className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{number}</span>
                <div><h3 className="text-sm font-semibold">{heading}</h3><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{body}</p></div>
              </div>
            ))}
            <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row">
              <Button asChild variant="outline" className="flex-1"><a href={AAOCREW_INSTALL_URL} target="_blank" rel="noreferrer"><ArrowDownToLine className="mr-2 h-4 w-4" /> Install 26Flow extension</a></Button>
              <Button asChild variant="outline" className="flex-1"><a href={MUSE_AI_URL} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-2 h-4 w-4" /> Open Muse.ai in new tab</a></Button>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">If Muse.ai says “refused to connect” or shows ERR_BLOCKED_BY_RESPONSE, it was opened inside another page. Open https://muse.ai directly in a normal browser tab instead. Muse.ai controls generation availability and output settings; returned media stays in the external extension.</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Saved handoffs <span className="ml-1 font-normal text-muted-foreground">({workflowsQuery.data?.length || 0})</span></CardTitle>
          <CardDescription>Re-download a workflow, load its settings, or check the file returned by the 26Flow extension.</CardDescription>
        </CardHeader>
        <CardContent>
          {workflowsQuery.isLoading ? (
            <div className="space-y-3" aria-label="Loading resources"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div>
          ) : workflowsQuery.isError ? (
            <Alert variant="destructive"><AlertCircle className="h-4 w-4" /><AlertTitle>Workflow history unavailable</AlertTitle><AlertDescription>Saved handoffs could not be loaded. Refresh the page and try again.</AlertDescription></Alert>
          ) : !workflowsQuery.data?.length ? (
            <div className="rounded-lg border border-dashed py-10 text-center">
              <FileJson className="mx-auto mb-3 h-9 w-9 text-muted-foreground" />
              <h3 className="font-semibold">No AAOCrew handoffs yet</h3>
              <p className="mt-1 text-sm text-muted-foreground">Save your first prepared workflow above.</p>
            </div>
          ) : (
            <Table>
              <TableHeader><TableRow><TableHead>Workflow</TableHead><TableHead>Status</TableHead><TableHead>Scenes</TableHead><TableHead>Returned media</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {workflowsQuery.data.map((workflow) => {
                  const summary = resultSummary(workflow.result_summary);
                  const ownsWorkflow = workflow.user_id === user?.id;
                  return (
                    <TableRow key={workflow.id}>
                      <TableCell><button type="button" className="text-left font-medium text-primary hover:underline" onClick={() => loadWorkflow(workflow)}>{workflow.title}</button><div className="mt-1 text-xs text-muted-foreground">{workflow.aspect_ratio} · {new Date(workflow.updated_at).toLocaleDateString()}</div></TableCell>
                      <TableCell>{statusBadge(workflow.status)}</TableCell>
                      <TableCell>{workflow.scene_count}</TableCell>
                      <TableCell>{workflow.status === "returned" ? <span>{Number(summary.generatedVideos || 0)} videos · {Number(summary.generatedImages || 0)} images</span> : <span className="text-muted-foreground">Not checked</span>}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap justify-end gap-2">
                          <Button type="button" size="sm" variant="outline" onClick={() => downloadWorkflow(workflow)}><ArrowDownToLine className="mr-1 h-3.5 w-3.5" /> Download</Button>
                          {canEdit && ownsWorkflow && <Button type="button" size="sm" variant="outline" onClick={() => startReturnImport(workflow)} disabled={returnMutation.isPending}><Play className="mr-1 h-3.5 w-3.5" /> Check return</Button>}
                          {canEdit && ownsWorkflow && <Button type="button" size="icon" variant="ghost" aria-label={`Delete ${workflow.title}`} onClick={() => setDeleteTarget(workflow)}><Trash2 className="h-4 w-4 text-destructive" /></Button>}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <input ref={fileInputRef} type="file" accept=".json,application/json" className="hidden" aria-label="AAOCrew return file" onChange={(event) => void handleReturnFile(event.target.files?.[0])} />

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleteTarget?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>This removes the saved handoff and its returned-run summary from Matango. Downloaded files and media in the external extension are not deleted.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget)} disabled={deleteMutation.isPending}>
              {deleteMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />} Delete handoff
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
