CREATE TABLE public.content_ai_controls(user_id uuid PRIMARY KEY,tenant_id uuid NOT NULL, pause_reason text,updated_at timestamptz NOT NULL DEFAULT now(),CHECK(tenant_id=user_id));
GRANT SELECT ON public.content_ai_controls TO authenticated;GRANT ALL ON public.content_ai_controls TO service_role;ALTER TABLE public.content_ai_controls ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read content AI state" ON public.content_ai_controls FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE TABLE public.content_audit_logs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL,tenant_id uuid NOT NULL,action text NOT NULL,resource_id uuid,details jsonb NOT NULL DEFAULT '{}',created_at timestamptz NOT NULL DEFAULT now(),CHECK(tenant_id=user_id));
GRANT SELECT ON public.content_audit_logs TO authenticated;GRANT SELECT,INSERT ON public.content_audit_logs TO service_role;ALTER TABLE public.content_audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read studio audit history" ON public.content_audit_logs FOR SELECT TO authenticated USING(user_id=(select auth.uid()));CREATE INDEX content_audit_logs_owner_idx ON public.content_audit_logs(user_id,created_at DESC);
CREATE OR REPLACE FUNCTION public.start_content_operation(p_user uuid,p_id uuid,p_action text,p_item text,p_project uuid,p_campaign uuid,p_credits integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE prior public.content_operations; charged jsonb;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('content:'||p_user::text));
 IF EXISTS(SELECT 1 FROM content_ai_controls WHERE user_id=p_user AND pause_reason IS NOT NULL) THEN RETURN jsonb_build_object('ok',false,'error','paused');END IF;
 IF EXISTS(SELECT 1 FROM content_operations WHERE user_id=p_user AND status='running' AND lease_until<now()) THEN
 UPDATE content_operations SET status='unconfirmed',error='This run expired without a confirmed result. Review its history before starting another.' WHERE user_id=p_user AND status='running' AND lease_until<now();
 INSERT INTO content_ai_controls(user_id,tenant_id,pause_reason) VALUES(p_user,p_user,'An earlier result is unconfirmed. Review processing history before resuming.') ON CONFLICT(user_id) DO UPDATE SET pause_reason=excluded.pause_reason,updated_at=now();
 RETURN jsonb_build_object('ok',false,'error','paused'); END IF;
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
REVOKE ALL ON FUNCTION public.start_content_operation(uuid,uuid,text,text,uuid,uuid,integer) FROM PUBLIC,anon,authenticated;GRANT EXECUTE ON FUNCTION public.start_content_operation(uuid,uuid,text,text,uuid,uuid,integer) TO service_role;