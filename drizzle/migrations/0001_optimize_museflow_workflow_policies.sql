DROP POLICY "Owners and organization members view MuseFlow workflows" ON public.museflow_workflows;
CREATE POLICY "Owners and organization members view MuseFlow workflows"
ON public.museflow_workflows FOR SELECT TO authenticated
USING (
  (select auth.uid()) = user_id
  OR (org_id IS NOT NULL AND (select public.is_org_member((select auth.uid()), org_id)))
);

DROP POLICY "Owners create permitted MuseFlow workflows" ON public.museflow_workflows;
CREATE POLICY "Owners create permitted MuseFlow workflows"
ON public.museflow_workflows FOR INSERT TO authenticated
WITH CHECK (
  (select auth.uid()) = user_id
  AND NOT (select public.has_role((select auth.uid()), 'read_only'))
  AND (
    org_id IS NULL
    OR EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = org_id AND o.owner_id = (select auth.uid()))
    OR EXISTS (SELECT 1 FROM public.memberships m WHERE m.organization_id = org_id AND m.user_id = (select auth.uid()) AND m.role <> 'viewer')
  )
  AND (
    brand_id IS NULL
    OR EXISTS (
      SELECT 1 FROM public.business_dna b
      WHERE b.id = brand_id AND (b.user_id = (select auth.uid()) OR (org_id IS NOT NULL AND b.org_id = org_id))
    )
  )
  AND (
    script_id IS NULL
    OR EXISTS (SELECT 1 FROM public.video_scripts s WHERE s.id = script_id AND s.user_id = (select auth.uid()))
  )
);

DROP POLICY "Owners update permitted MuseFlow workflows" ON public.museflow_workflows;
CREATE POLICY "Owners update permitted MuseFlow workflows"
ON public.museflow_workflows FOR UPDATE TO authenticated
USING ((select auth.uid()) = user_id AND NOT (select public.has_role((select auth.uid()), 'read_only')))
WITH CHECK (
  (select auth.uid()) = user_id
  AND NOT (select public.has_role((select auth.uid()), 'read_only'))
  AND (
    org_id IS NULL
    OR EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = org_id AND o.owner_id = (select auth.uid()))
    OR EXISTS (SELECT 1 FROM public.memberships m WHERE m.organization_id = org_id AND m.user_id = (select auth.uid()) AND m.role <> 'viewer')
  )
  AND (
    brand_id IS NULL
    OR EXISTS (SELECT 1 FROM public.business_dna b WHERE b.id = brand_id AND (b.user_id = (select auth.uid()) OR (org_id IS NOT NULL AND b.org_id = org_id)))
  )
  AND (
    script_id IS NULL OR EXISTS (SELECT 1 FROM public.video_scripts s WHERE s.id = script_id AND s.user_id = (select auth.uid()))
  )
);

DROP POLICY "Owners delete MuseFlow workflows" ON public.museflow_workflows;
CREATE POLICY "Owners delete MuseFlow workflows"
ON public.museflow_workflows FOR DELETE TO authenticated
USING ((select auth.uid()) = user_id AND NOT (select public.has_role((select auth.uid()), 'read_only')));