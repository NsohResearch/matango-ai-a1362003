import { useState, useRef, useCallback, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Users, Plus, Sparkles, Eye, Loader2, Brain, Zap, ChevronRight, Upload, X, ImageIcon, Images, Pencil, Trash2, Save } from "lucide-react";
import { useInfluencers, useCreateInfluencer, useUpdateInfluencer, useDeleteInfluencer, useBrandBrains } from "@/hooks/useData";
import { aiGenerate } from "@/lib/edge-functions";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { estimateCredits, formatCredits } from "@/lib/credits";
import StepTransition from "@/components/system/StepTransition";
import { supabase } from "@/integrations/supabase/client";
import { resolveAssetUrl, uploadFile } from "@/lib/storage";
import { useAuth } from "@/hooks/useAuth";
import { useQueryClient } from "@tanstack/react-query";

const PERSONA_TYPES = [
  { value: "Founder", label: "Founder", desc: "Visionary leader sharing insights" },
  { value: "Educator", label: "Educator", desc: "Hands-on expert with how-tos" },
  { value: "Analyst", label: "Analyst", desc: "Data-driven thought leader" },
  { value: "Creator", label: "Creator", desc: "Creative content builder" },
  { value: "Custom", label: "Custom", desc: "Define your own persona" },
];

const STYLE_PRESETS = [
  { value: "realistic", label: "Realistic" },
  { value: "cinematic", label: "Cinematic" },
  { value: "professional", label: "Professional" },
  { value: "cyber-noir", label: "Cyber Noir" },
];

/** Resolves a storage path or URL to a displayable image */
const TrainingImageThumb = ({ urlOrPath, bucket, index }: { urlOrPath: string; bucket: string; index: number }) => {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (urlOrPath.startsWith("http") || urlOrPath.startsWith("data:")) {
      setSrc(urlOrPath);
    } else {
      resolveAssetUrl(urlOrPath, bucket, false).then((url) => setSrc(url));
    }
  }, [urlOrPath, bucket]);
  return (
    <div className="aspect-square rounded-lg overflow-hidden border border-border bg-muted">
      {src ? <img src={src} alt={`Training ${index + 1}`} className="w-full h-full object-cover" /> : <div className="w-full h-full animate-pulse bg-muted" />}
    </div>
  );
};

const InfluencerStudioPage = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [pictureFor, setPictureFor] = useState<string | null>(null);
  const { data: influencers, isLoading } = useInfluencers();
  const { data: brands } = useBrandBrains();
  const update = useUpdateInfluencer();
  const remove = useDeleteInfluencer();
  const create = useCreateInfluencer();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const brandId = searchParams.get("brandId");

  const [showCreate, setShowCreate] = useState(false);
  const [expandedCard, setExpandedCard] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [referenceImages, setReferenceImages] = useState<{ file: File; preview: string }[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{ name: string; bio: string; personality: string; persona_type: string }>({ name: "", bio: "", personality: "", persona_type: "" });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    name: "", bio: "", personality: "", persona_type: "Founder",
    style_preset: "realistic", brand_id: brandId || "",
    character_weight: 0.8, tags: "",
  });

  const activeBrand = brands?.find((b) => b.id === form.brand_id);
  const creditCost = estimateCredits("influencer-assist");

  const MAX_IMAGES = 3;
  const MAX_SIZE_MB = 10;

  const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp"];
  const MIN_DIMENSION = 256;

  const addFiles = useCallback((files: FileList | File[]) => {
    const newFiles = Array.from(files).filter((f) => {
      if (!ALLOWED_TYPES.includes(f.type)) { toast.error(`${f.name}: only PNG, JPG, and WebP are accepted`); return false; }
      if (f.size > MAX_SIZE_MB * 1024 * 1024) { toast.error(`${f.name} exceeds ${MAX_SIZE_MB}MB`); return false; }
      if (f.size < 1024) { toast.error(`${f.name} is too small (likely corrupt)`); return false; }
      return true;
    });
    // Check for duplicates by name+size
    const existingKeys = new Set(referenceImages.map((r) => `${r.file.name}_${r.file.size}`));
    const deduped = newFiles.filter((f) => {
      if (existingKeys.has(`${f.name}_${f.size}`)) { toast.warning(`${f.name} already added`); return false; }
      return true;
    });

    // Validate dimensions via Image load
    deduped.forEach((file) => {
      const url = URL.createObjectURL(file);
      const img = new window.Image();
      img.onload = () => {
        if (img.width < MIN_DIMENSION || img.height < MIN_DIMENSION) {
          toast.error(`${file.name}: must be at least ${MIN_DIMENSION}×${MIN_DIMENSION}px (got ${img.width}×${img.height})`);
          URL.revokeObjectURL(url);
          return;
        }
        setReferenceImages((prev) => {
          const remaining = MAX_IMAGES - prev.length;
          if (remaining <= 0) { toast.error(`Maximum ${MAX_IMAGES} images allowed`); URL.revokeObjectURL(url); return prev; }
          return [...prev, { file, preview: url }];
        });
      };
      img.onerror = () => { toast.error(`${file.name}: failed to load — file may be corrupt`); URL.revokeObjectURL(url); };
      img.src = url;
    });
  }, [referenceImages]);

  const removeImage = (index: number) => {
    setReferenceImages((prev) => {
      URL.revokeObjectURL(prev[index].preview);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    addFiles(e.dataTransfer.files);
  }, [addFiles]);

  // Files must sit in the person's own folder, or storage refuses them.
  const uploadPicture = async (influencerId: string, file: File) => {
    const ext = file.name.split(".").pop() || "jpg";
    const { path, error } = await uploadFile("training-images", `${user!.id}/influencers/${influencerId}/${crypto.randomUUID()}.${ext}`, file);
    if (error) throw new Error(error);
    return path;
  };

  const uploadImagesToStorage = (influencerId: string) => Promise.all(referenceImages.map((img) => uploadPicture(influencerId, img.file)));

  const savePictures = async (influencerId: string, paths: string[]) => {
    const { error } = await supabase.from("influencers").update({
      avatar_url: paths[0], // Store path, resolve on render
      stats: { training_image_paths: paths, training_bucket: "training-images", trained_at: new Date().toISOString() },
    }).eq("id", influencerId);
    if (error) throw error;
    await qc.invalidateQueries({ queryKey: ["influencers"] });
  };

  const changePicture = async (influencerId: string, file?: File) => {
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) { toast.error("Choose a PNG, JPG or WebP picture"); return; }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) { toast.error(`The picture is larger than ${MAX_SIZE_MB}MB`); return; }
    setPictureFor(influencerId);
    try {
      await savePictures(influencerId, [await uploadPicture(influencerId, file)]);
      toast.success("Picture saved. New videos will use this face.");
    } catch (err) {
      console.error("Picture upload failed:", err);
      toast.error("The picture could not be saved. Please try again.");
    } finally {
      setPictureFor(null);
    }
  };

  const handleAIAssist = async () => {
    if (!form.brand_id) { toast.error("Select a Brand Brain first"); return; }
    setGenerating(true);
    try {
      const brand = brands?.find((b) => b.id === form.brand_id);
      const prompt = JSON.stringify({
        brandBrain: {
          productName: brand?.product_name || brand?.brand_name || "",
          icp: JSON.stringify(brand?.icp_personas || []),
          tone: brand?.brand_tone || "",
          claims: (brand?.claims_proof as any[])?.map((c: any) => c.claim) || [],
          forbiddenPhrases: brand?.forbidden_phrases || [],
        },
        personaType: form.persona_type,
        stylePreference: form.style_preset,
        tags: form.tags ? form.tags.split(",").map((t) => t.trim()) : [],
      });

      const res = await aiGenerate(prompt, "influencer-assist");
      const data = JSON.parse(res.content);

      setForm((f) => ({
        ...f,
        name: data.name || f.name,
        bio: data.bio || f.bio,
        personality: data.personality || f.personality,
      }));

      toast.success(`AI draft generated! (${formatCredits(res.credits_used || creditCost)} used)`);
    } catch (err: any) {
      toast.error(err.message || "AI generation failed");
    } finally {
      setGenerating(false);
    }
  };

  const handleCreate = async () => {
    if (!form.name) return;
    setUploadingImages(true);
    try {
      create.mutate(
        {
          name: form.name,
          bio: form.bio,
          personality: form.personality,
          persona_type: form.persona_type.toLowerCase(),
        },
        {
          onSuccess: async (data: any) => {
            // Upload reference images if any
            if (referenceImages.length > 0 && data?.id) {
              try {
                const paths = await uploadImagesToStorage(data.id);
                await savePictures(data.id, paths);
                toast.success(`Influencer created with ${paths.length} training image(s)!`);
              } catch (err) {
                toast.warning("Influencer created but image upload failed");
              }
            } else {
              toast.success("Influencer created! Proceed to script generation.");
            }
            setShowCreate(false);
            setReferenceImages([]);
            setForm({ name: "", bio: "", personality: "", persona_type: "Founder", style_preset: "realistic", brand_id: brandId || "", character_weight: 0.8, tags: "" });
            setUploadingImages(false);
          },
          onError: () => setUploadingImages(false),
        }
      );
    } catch {
      setUploadingImages(false);
    }
  };

  const isCreating = create.isPending || uploadingImages;

  return (
    <DashboardLayout>
      <div className="p-6 lg:p-8 max-w-6xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="font-display text-3xl font-bold flex items-center gap-2">
              <Users className="h-8 w-8 text-primary" /> Influencer Studio
            </h1>
            <p className="mt-1 text-muted-foreground">Create AI-powered influencers aligned to your Brand Brain.</p>
          </div>
          <button onClick={() => setShowCreate(true)}
            className="px-4 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors flex items-center gap-2">
            <Plus className="h-4 w-4" /> Create Influencer
          </button>
        </div>

        {/* AI-Assisted Creation Panel */}
        {showCreate && (
          <div className="glass-card rounded-xl p-6 mb-6 border border-primary/20">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-semibold flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" /> AI-Assisted Influencer Creation
              </h3>
              <button onClick={() => setShowCreate(false)} className="text-muted-foreground hover:text-foreground text-sm">Cancel</button>
            </div>

            {/* Brand selector */}
            <div className="mb-4 p-3 rounded-lg bg-secondary/50 border border-border">
              <label className="text-xs font-medium text-muted-foreground mb-1 block flex items-center gap-1">
                <Brain className="h-3 w-3" /> Brand Brain (required for AI assist)
              </label>
              <select value={form.brand_id} onChange={(e) => setForm((f) => ({ ...f, brand_id: e.target.value }))}
                className="w-full rounded-lg border border-border bg-background px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50">
                <option value="">Select a brand...</option>
                {brands?.map((b) => <option key={b.id} value={b.id}>{b.brand_name || "Untitled Brand"}</option>)}
              </select>
              {activeBrand && (
                <p className="text-xs text-muted-foreground mt-1">Tone: {activeBrand.brand_tone} · Category: {activeBrand.category}</p>
              )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Persona Type</label>
                <select value={form.persona_type} onChange={(e) => setForm((f) => ({ ...f, persona_type: e.target.value }))}
                  className="w-full rounded-lg border border-border bg-secondary px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50">
                  {PERSONA_TYPES.map((p) => <option key={p.value} value={p.value}>{p.label} — {p.desc}</option>)}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Visual Style</label>
                <select value={form.style_preset} onChange={(e) => setForm((f) => ({ ...f, style_preset: e.target.value }))}
                  className="w-full rounded-lg border border-border bg-secondary px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50">
                  {STYLE_PRESETS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Character Weight</label>
                <input type="range" min="0" max="1" step="0.1" value={form.character_weight}
                  onChange={(e) => setForm((f) => ({ ...f, character_weight: parseFloat(e.target.value) }))}
                  className="w-full mt-2" />
                <span className="text-xs text-muted-foreground">{form.character_weight}</span>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Tags</label>
                <input value={form.tags} onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
                  className="w-full rounded-lg border border-border bg-secondary px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  placeholder="tech, B2B, startup" />
              </div>
            </div>

            {/* AI Generate Button */}
            <div className="mb-4 flex items-center gap-3">
              <button onClick={handleAIAssist} disabled={generating || !form.brand_id}
                className="px-5 py-2.5 rounded-lg bg-accent text-accent-foreground text-sm font-medium hover:bg-accent/90 disabled:opacity-50 flex items-center gap-2">
                {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {generating ? "Generating..." : "AI Generate Draft"}
              </button>
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Zap className="h-3 w-3" /> {formatCredits(creditCost)}
              </span>
            </div>

            {/* Manual fields */}
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Name *</label>
                <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-lg border border-border bg-secondary px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50" placeholder="Influencer name" />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Bio</label>
                <input value={form.bio} onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
                  className="w-full rounded-lg border border-border bg-secondary px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50" placeholder="Brief description" />
              </div>
            </div>
            <div className="mb-4">
              <label className="text-sm font-medium mb-1 block">Personality</label>
              <textarea value={form.personality} onChange={(e) => setForm((f) => ({ ...f, personality: e.target.value }))}
                className="w-full rounded-lg border border-border bg-secondary px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 min-h-[80px]"
                placeholder="e.g. Confident, data-driven, uses clear analogies..." />
            </div>

            {/* Reference Images Upload */}
            <div className="mb-4 p-4 rounded-lg bg-secondary/30 border border-border">
              <div className="flex items-center gap-2 mb-1">
                <Upload className="h-4 w-4 text-primary" />
                <h4 className="text-sm font-semibold">Reference Images</h4>
              </div>
              <p className="text-xs text-muted-foreground mb-3">
                Upload 1–3 high-quality images. More images improve training quality.
              </p>

              {/* Thumbnails */}
              {referenceImages.length > 0 && (
                <div className="flex gap-3 mb-3">
                  {referenceImages.map((img, i) => (
                    <div key={i} className="relative w-24 h-24 rounded-lg overflow-hidden border border-border group/thumb">
                      <img src={img.preview} alt={`Reference ${i + 1}`} className="w-full h-full object-cover" />
                      <button onClick={() => removeImage(i)}
                        className="absolute top-1 right-1 p-0.5 rounded-full bg-destructive text-destructive-foreground opacity-0 group-hover/thumb:opacity-100 transition-opacity">
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Dropzone */}
              {referenceImages.length < MAX_IMAGES && (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleDrop}
                  className="border-2 border-dashed border-border rounded-lg p-8 text-center cursor-pointer hover:border-primary/50 transition-colors"
                >
                  <Upload className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm font-medium">Click to upload or drag and drop</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    PNG, JPG up to {MAX_SIZE_MB}MB each (max {MAX_IMAGES} images)
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    className="hidden"
                    onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }}
                  />
                </div>
              )}
            </div>

            <div className="flex gap-3 justify-end">
              <button onClick={() => { setShowCreate(false); setReferenceImages([]); }} className="px-4 py-2 rounded-lg border border-border text-sm text-muted-foreground hover:text-foreground">Cancel</button>
              <button onClick={handleCreate} disabled={isCreating || !form.name}
                className="px-5 py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 flex items-center gap-2">
                {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {referenceImages.length > 0 ? "Create Influencer & Start Training" : "Create Influencer"}
              </button>
            </div>
          </div>
        )}

        {/* Grid */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : influencers && influencers.length > 0 ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {influencers.map((inf) => {
              const isEditing = editingId === inf.id;
              return (
              <div key={inf.id} className="glass-card rounded-xl p-5 hover:border-primary/30 transition-colors group">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-primary/20 flex items-center justify-center text-primary font-bold text-lg">
                    {inf.avatar_url ? (
                      <TrainingImageThumb urlOrPath={inf.avatar_url} bucket="training-images" index={0} />
                    ) : (
                      inf.name.charAt(0)
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full ${inf.status === "active" ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"}`}>
                      {inf.status}
                    </span>
                    <button
                      onClick={() => {
                        if (isEditing) {
                          setEditingId(null);
                        } else {
                          setEditingId(inf.id);
                          setEditForm({
                            name: inf.name,
                            bio: inf.bio || "",
                            personality: inf.personality || "",
                            persona_type: inf.persona_type || "custom",
                          });
                        }
                      }}
                      className="p-1 rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                      title={isEditing ? "Cancel edit" : "Edit influencer"}
                    >
                      {isEditing ? <X className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Delete "${inf.name}"? This cannot be undone.`)) {
                          remove.mutate(inf.id);
                        }
                      }}
                      className="p-1 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                      title="Delete influencer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="space-y-3">
                    <label className="block text-xs font-medium text-muted-foreground">
                      Picture used to keep the same face in videos
                      <input type="file" accept={ALLOWED_TYPES.join(",")} disabled={pictureFor === inf.id}
                        onChange={(e) => { void changePicture(inf.id, e.target.files?.[0]); e.target.value = ""; }}
                        className="mt-1 block w-full text-xs text-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-xs file:font-medium file:text-foreground" />
                      {pictureFor === inf.id && <span className="flex items-center gap-1 mt-1"><Loader2 className="h-3 w-3 animate-spin" /> Saving picture...</span>}
                    </label>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1 block">Name</label>
                      <input value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                        className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50" />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1 block">Persona Type</label>
                      <select value={editForm.persona_type} onChange={(e) => setEditForm((f) => ({ ...f, persona_type: e.target.value }))}
                        className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50">
                        {PERSONA_TYPES.map((p) => <option key={p.value} value={p.value.toLowerCase()}>{p.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1 block">Bio</label>
                      <input value={editForm.bio} onChange={(e) => setEditForm((f) => ({ ...f, bio: e.target.value }))}
                        className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50" placeholder="Brief description" />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground mb-1 block">Personality</label>
                      <textarea value={editForm.personality} onChange={(e) => setEditForm((f) => ({ ...f, personality: e.target.value }))}
                        className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 min-h-[60px]"
                        placeholder="e.g. Confident, data-driven..." />
                    </div>
                    <div className="flex gap-2 justify-end">
                      <button onClick={() => setEditingId(null)} className="px-3 py-1.5 rounded-lg border border-border text-xs text-muted-foreground hover:text-foreground">Cancel</button>
                      <button
                        onClick={() => {
                          update.mutate({ id: inf.id, ...editForm }, { onSuccess: () => setEditingId(null) });
                        }}
                        disabled={update.isPending || !editForm.name}
                        className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 disabled:opacity-50 flex items-center gap-1"
                      >
                        {update.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <h3 className="font-display font-semibold">{inf.name}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5 capitalize">{inf.persona_type || "Custom"} persona</p>
                    {inf.bio && <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{inf.bio}</p>}

                    {/* Training Images Review */}
                    {(() => {
                      const stats = inf.stats as any;
                      // Support both new path-based and legacy URL-based storage
                      const trainingPaths: string[] = stats?.training_image_paths || [];
                      const legacyImages: string[] = stats?.training_images || [];
                      const bucket = stats?.training_bucket || "training-images";
                      const hasImages = trainingPaths.length > 0 || legacyImages.length > 0 || inf.avatar_url;
                      if (!hasImages) return null;

                      const imageSources = trainingPaths.length > 0 ? trainingPaths : legacyImages;
                      const allImages = imageSources.length > 0 ? imageSources : (inf.avatar_url ? [inf.avatar_url] : []);
                      const isExpanded = expandedCard === inf.id;
                      return (
                        <div className="mt-3">
                          <button
                            onClick={() => setExpandedCard(isExpanded ? null : inf.id)}
                            className="flex items-center gap-1.5 text-xs font-medium text-primary hover:text-primary/80 transition-colors"
                          >
                            <Images className="h-3.5 w-3.5" />
                            {allImages.length} Training Image{allImages.length !== 1 ? "s" : ""}
                            <ChevronRight className={`h-3 w-3 transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                          </button>
                          {isExpanded && (
                            <div className="mt-2 grid grid-cols-3 gap-2">
                              {allImages.map((urlOrPath, i) => (
                                <TrainingImageThumb key={i} urlOrPath={urlOrPath} bucket={bucket} index={i} />
                              ))}
                            </div>
                          )}
                          {stats?.trained_at && (
                            <p className="text-[10px] text-muted-foreground mt-1">
                              Trained {new Date(stats.trained_at).toLocaleDateString()}
                            </p>
                          )}
                        </div>
                      );
                    })()}

                    <div className="flex gap-2 mt-4 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => navigate(`/video-scripts?influencerId=${inf.id}&brandId=${inf.brand_id || ""}`)}
                        className="flex-1 px-3 py-2 rounded-lg bg-primary/10 text-primary text-xs font-medium hover:bg-primary/20 flex items-center justify-center gap-1">
                        <Sparkles className="h-3 w-3" /> Generate Script
                      </button>
                      <button onClick={() => navigate(`/influencer/${inf.id}`)}
                        className="p-2 rounded-lg bg-secondary text-muted-foreground hover:text-foreground">
                        <Eye className="h-4 w-4" />
                      </button>
                    </div>
                  </>
                )}
              </div>
              );
            })}
          </div>
        ) : (
          <div className="glass-card rounded-xl p-12 text-center">
            <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="font-display text-lg font-semibold mb-2">No influencers yet</h3>
            <p className="text-sm text-muted-foreground mb-4">Create your first AI influencer aligned to your Brand Brain.</p>
            <button onClick={() => setShowCreate(true)}
              className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90">
              Create Your First Influencer
            </button>
          </div>
        )}

        <StepTransition stepId={5} />
      </div>
    </DashboardLayout>
  );
};

export default InfluencerStudioPage;
