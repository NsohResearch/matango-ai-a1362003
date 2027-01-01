CREATE TABLE public.content_projects (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, tenant_id uuid NOT NULL,
 title text NOT NULL CHECK (length(title) BETWEEN 1 AND 160), source_path text NOT NULL, duration numeric NOT NULL CHECK(duration > 0 AND duration <= 3600),
 source_asset_id uuid REFERENCES public.asset_library(id) ON DELETE SET NULL, brand_id uuid REFERENCES public.business_dna(id) ON DELETE SET NULL,
 transcript jsonb NOT NULL DEFAULT '[]', outputs jsonb NOT NULL DEFAULT '{}', recording_tracks jsonb NOT NULL DEFAULT '[]',
 embedding double precision[], pause_reason text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), CHECK(tenant_id=user_id)
);
GRANT SELECT ON public.content_projects TO authenticated; GRANT ALL ON public.content_projects TO service_role;
ALTER TABLE public.content_projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read studio projects" ON public.content_projects FOR SELECT TO authenticated USING(user_id=(select auth.uid()) AND tenant_id=(select auth.uid()));
CREATE INDEX content_projects_owner_idx ON public.content_projects(user_id,created_at DESC,id);
CREATE INDEX content_projects_asset_idx ON public.content_projects(source_asset_id); CREATE INDEX content_projects_brand_idx ON public.content_projects(brand_id);
CREATE TABLE public.content_operations (
 id uuid PRIMARY KEY, user_id uuid NOT NULL, tenant_id uuid NOT NULL, project_id uuid REFERENCES public.content_projects(id) ON DELETE CASCADE,
 campaign_id uuid REFERENCES public.unified_campaigns(id) ON DELETE CASCADE, action text NOT NULL CHECK(action IN ('transcribe','repurpose','search','demand')),
 item_key text NOT NULL, status text NOT NULL DEFAULT 'running' CHECK(status IN ('running','completed','failed','unconfirmed')),
 credits integer NOT NULL CHECK(credits>0), attempts integer NOT NULL DEFAULT 1 CHECK(attempts=1), paid_calls integer NOT NULL DEFAULT 0 CHECK(paid_calls<=2),
 result jsonb, error text, refunded boolean NOT NULL DEFAULT false, lease_until timestamptz NOT NULL DEFAULT(now()+interval '30 minutes'), created_at timestamptz NOT NULL DEFAULT now(), CHECK(tenant_id=user_id),
 UNIQUE(user_id,action,item_key)
);
GRANT SELECT ON public.content_operations TO authenticated; GRANT ALL ON public.content_operations TO service_role;
ALTER TABLE public.content_operations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read studio processing" ON public.content_operations FOR SELECT TO authenticated USING(user_id=(select auth.uid()) AND tenant_id=(select auth.uid()));
CREATE INDEX content_operations_user_idx ON public.content_operations(user_id,created_at DESC); CREATE INDEX content_operations_project_idx ON public.content_operations(project_id); CREATE INDEX content_operations_campaign_idx ON public.content_operations(campaign_id);
CREATE UNIQUE INDEX content_operations_single_flight ON public.content_operations(user_id) WHERE status='running';
ALTER TABLE public.unified_campaigns ADD COLUMN demand_config jsonb NOT NULL DEFAULT '{}';
CREATE OR REPLACE FUNCTION public.start_content_operation(p_user uuid,p_id uuid,p_action text,p_item text,p_project uuid,p_campaign uuid,p_credits integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE prior public.content_operations; charged jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('content:'||p_user::text));
 SELECT * INTO prior FROM content_operations WHERE user_id=p_user AND (id=p_id OR (action=p_action AND item_key=p_item));
 IF FOUND THEN RETURN jsonb_build_object('ok',true,'repeat',true,'id',prior.id,'status',prior.status); END IF;
 IF EXISTS(SELECT 1 FROM content_operations WHERE user_id=p_user AND status='running') THEN RETURN jsonb_build_object('ok',false,'error','busy'); END IF;
 IF p_project IS NOT NULL AND NOT EXISTS(SELECT 1 FROM content_projects WHERE id=p_project AND user_id=p_user AND pause_reason IS NULL) THEN RETURN jsonb_build_object('ok',false,'error','project_unavailable'); END IF;
 IF p_campaign IS NOT NULL AND NOT EXISTS(SELECT 1 FROM unified_campaigns WHERE id=p_campaign AND user_id=p_user) THEN RETURN jsonb_build_object('ok',false,'error','campaign_unavailable'); END IF;
 charged:=deduct_credits(p_user,p_credits,'content_studio','content_operation',p_id,'content:'||p_id::text);
 IF NOT (charged->>'success')::boolean THEN RETURN jsonb_build_object('ok',false,'error',charged->>'error','balance',charged->'balance'); END IF;
 INSERT INTO content_operations(id,user_id,tenant_id,project_id,campaign_id,action,item_key,credits) VALUES(p_id,p_user,p_user,p_project,p_campaign,p_action,p_item,p_credits);
 RETURN jsonb_build_object('ok',true,'repeat',false,'id',p_id);
END $$;
REVOKE ALL ON FUNCTION public.start_content_operation(uuid,uuid,text,text,uuid,uuid,integer) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.start_content_operation(uuid,uuid,text,text,uuid,uuid,integer) TO service_role;
CREATE OR REPLACE FUNCTION public.fail_content_operation(p_id uuid,p_message text,p_unknown boolean DEFAULT false) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE op public.content_operations;
BEGIN
 SELECT * INTO op FROM content_operations WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR op.status<>'running' THEN RETURN; END IF;
 IF NOT p_unknown THEN PERFORM refund_credits(op.user_id,op.credits,'content_studio_failed','content_operation',op.id); END IF;
 UPDATE content_operations SET status=CASE WHEN p_unknown THEN 'unconfirmed' ELSE 'failed' END,error=p_message,refunded=NOT p_unknown WHERE id=p_id;
END $$;
REVOKE ALL ON FUNCTION public.fail_content_operation(uuid,text,boolean) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.fail_content_operation(uuid,text,boolean) TO service_role;
CREATE OR REPLACE FUNCTION public.search_content_projects(p_user uuid,p_vector double precision[]) RETURNS TABLE(id uuid,title text,similarity double precision) LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
 SELECT cp.id,cp.title, score.val FROM content_projects cp CROSS JOIN LATERAL (
 SELECT sum(e.x*q.x)/nullif(sqrt(sum(e.x*e.x))*sqrt(sum(q.x*q.x)),0) val FROM unnest(cp.embedding) WITH ORDINALITY e(x,i) JOIN unnest(p_vector) WITH ORDINALITY q(x,i) USING(i)
 ) score WHERE cp.user_id=p_user AND cp.embedding IS NOT NULL AND array_length(cp.embedding,1)=array_length(p_vector,1) ORDER BY score.val DESC NULLS LAST,cp.id LIMIT 20
$$;
REVOKE ALL ON FUNCTION public.search_content_projects(uuid,double precision[]) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.search_content_projects(uuid,double precision[]) TO service_role;
CREATE POLICY "Owners read private studio files" ON storage.objects FOR SELECT TO authenticated USING(bucket_id='content-studio' AND (storage.foldername(name))[1]=(select auth.uid())::text);
CREATE POLICY "Owners upload private studio files" ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='content-studio' AND (storage.foldername(name))[1]=(select auth.uid())::text);
CREATE POLICY "Owners delete private studio files" ON storage.objects FOR DELETE TO authenticated USING(bucket_id='content-studio' AND (storage.foldername(name))[1]=(select auth.uid())::text);