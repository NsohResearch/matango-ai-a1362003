CREATE TABLE public.museflow_workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  org_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  brand_id uuid REFERENCES public.business_dna(id) ON DELETE SET NULL,
  script_id uuid REFERENCES public.video_scripts(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  aspect_ratio text NOT NULL DEFAULT '9:16' CHECK (aspect_ratio IN ('9:16', '16:9', '1:1', '4:3', '3:4')),
  scene_count integer NOT NULL CHECK (scene_count > 0 AND scene_count <= 100),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'exported', 'returned')),
  definition jsonb NOT NULL,
  result_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  exported_at timestamptz,
  returned_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.museflow_workflows TO authenticated;
GRANT ALL ON public.museflow_workflows TO service_role;

ALTER TABLE public.museflow_workflows ENABLE ROW LEVEL SECURITY;

CREATE INDEX museflow_workflows_user_updated_idx ON public.museflow_workflows(user_id, updated_at DESC);
CREATE INDEX museflow_workflows_org_idx ON public.museflow_workflows(org_id);
CREATE INDEX museflow_workflows_brand_idx ON public.museflow_workflows(brand_id);
CREATE INDEX museflow_workflows_script_idx ON public.museflow_workflows(script_id);

CREATE POLICY "Owners and organization members view MuseFlow workflows"
ON public.museflow_workflows FOR SELECT TO authenticated
USING (
  auth.uid() = user_id
  OR (org_id IS NOT NULL AND public.is_org_member(auth.uid(), org_id))
);

CREATE POLICY "Owners create permitted MuseFlow workflows"
ON public.museflow_workflows FOR INSERT TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND NOT public.has_role(auth.uid(), 'read_only')
  AND (
    org_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.organizations o
      WHERE o.id = org_id AND o.owner_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.memberships m
      WHERE m.organization_id = org_id AND m.user_id = auth.uid() AND m.role <> 'viewer'
    )
  )
  AND (
    brand_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.business_dna b
      WHERE b.id = brand_id
        AND (b.user_id = auth.uid() OR (org_id IS NOT NULL AND b.org_id = org_id))
    )
  )
  AND (
    script_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.video_scripts s
      WHERE s.id = script_id AND s.user_id = auth.uid()
    )
  )
);

CREATE POLICY "Owners update permitted MuseFlow workflows"
ON public.museflow_workflows FOR UPDATE TO authenticated
USING (auth.uid() = user_id AND NOT public.has_role(auth.uid(), 'read_only'))
WITH CHECK (
  auth.uid() = user_id
  AND NOT public.has_role(auth.uid(), 'read_only')
  AND (
    org_id IS NULL
    OR EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = org_id AND o.owner_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.memberships m WHERE m.organization_id = org_id AND m.user_id = auth.uid() AND m.role <> 'viewer')
  )
  AND (
    brand_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.business_dna b
      WHERE b.id = brand_id AND (b.user_id = auth.uid() OR (org_id IS NOT NULL AND b.org_id = org_id))
    )
  )
  AND (
    script_id IS NULL
    OR EXISTS (SELECT 1 FROM public.video_scripts s WHERE s.id = script_id AND s.user_id = auth.uid())
  )
);

CREATE POLICY "Owners delete MuseFlow workflows"
ON public.museflow_workflows FOR DELETE TO authenticated
USING (auth.uid() = user_id AND NOT public.has_role(auth.uid(), 'read_only'));

CREATE TRIGGER update_museflow_workflows_timestamp
BEFORE UPDATE ON public.museflow_workflows
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();