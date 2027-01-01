
ALTER TABLE public.video_jobs
  ADD COLUMN IF NOT EXISTS title text,
  ADD COLUMN IF NOT EXISTS is_preview boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS project_id uuid,
  ADD COLUMN IF NOT EXISTS request_id uuid,
  ADD COLUMN IF NOT EXISTS attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS assembling_at timestamptz,
  ADD COLUMN IF NOT EXISTS completed_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS video_jobs_user_request_key ON public.video_jobs (user_id, request_id);
CREATE INDEX IF NOT EXISTS video_jobs_project_idx ON public.video_jobs (project_id);
CREATE INDEX IF NOT EXISTS video_jobs_retake_parent_idx ON public.video_jobs (retake_parent_id);

ALTER TABLE public.video_jobs DROP CONSTRAINT video_jobs_retake_parent_id_fkey,
  ADD CONSTRAINT video_jobs_retake_parent_id_fkey FOREIGN KEY (retake_parent_id) REFERENCES public.video_jobs(id) ON DELETE SET NULL;
ALTER TABLE public.video_outputs DROP CONSTRAINT video_outputs_video_job_id_fkey,
  ADD CONSTRAINT video_outputs_video_job_id_fkey FOREIGN KEY (video_job_id) REFERENCES public.video_jobs(id) ON DELETE CASCADE;
ALTER TABLE public.render_caps DROP CONSTRAINT render_caps_video_job_id_fkey,
  ADD CONSTRAINT render_caps_video_job_id_fkey FOREIGN KEY (video_job_id) REFERENCES public.video_jobs(id) ON DELETE CASCADE;

ALTER TABLE public.render_jobs
  ADD COLUMN IF NOT EXISTS clip_index integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS clip_path text,
  ADD COLUMN IF NOT EXISTS lease_at timestamptz;
ALTER TABLE public.render_jobs DROP CONSTRAINT render_jobs_status_check,
  ADD CONSTRAINT render_jobs_status_check CHECK (status = ANY (ARRAY['queued','submitting','processing','saving','completed','failed','retrying','cancelled']));
ALTER TABLE public.render_jobs DROP CONSTRAINT render_jobs_type_check,
  ADD CONSTRAINT render_jobs_type_check CHECK (type = ANY (ARRAY['script_to_video','image_to_video','audio_to_video','retake']));

DROP POLICY IF EXISTS "Users can insert own render jobs" ON public.render_jobs;
DROP POLICY IF EXISTS "Users can update own render jobs" ON public.render_jobs;
DROP POLICY IF EXISTS "Users manage own video jobs" ON public.video_jobs;
CREATE POLICY "Users view own video jobs" ON public.video_jobs FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "Users delete own finished video jobs" ON public.video_jobs FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id AND status IN ('completed','failed'));
DROP POLICY IF EXISTS "Users manage own video outputs" ON public.video_outputs;
CREATE POLICY "Users view own video outputs" ON public.video_outputs FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Users manage own render caps" ON public.render_caps;
CREATE POLICY "Users view own render caps" ON public.render_caps FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);

REVOKE EXECUTE ON FUNCTION public.deduct_credits(uuid, numeric, text, text, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.refund_credits(uuid, numeric, text, text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.increment_render_count(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.deduct_credits(uuid, numeric, text, text, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.refund_credits(uuid, numeric, text, text, uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.guard_profile_billing() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.credits := 20;
      NEW.plan := 'free';
    ELSIF NEW.credits IS DISTINCT FROM OLD.credits OR NEW.plan IS DISTINCT FROM OLD.plan THEN
      RAISE EXCEPTION 'Credits and plan are managed by billing' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_profile_billing BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_billing();

CREATE OR REPLACE FUNCTION public.start_video_job(p_user uuid, p_request uuid, p_credits integer, p_job jsonb, p_clips jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_id uuid;
  v_project uuid := nullif(p_job->>'project_id', '')::uuid;
  v_preview boolean := coalesce((p_job->>'is_preview')::boolean, false);
  v_paid jsonb;
BEGIN
  PERFORM 1 FROM profiles WHERE user_id = p_user FOR UPDATE;
  SELECT id INTO v_id FROM video_jobs WHERE user_id = p_user AND request_id = p_request;
  IF FOUND THEN RETURN jsonb_build_object('ok', true, 'id', v_id, 'repeat', true); END IF;

  IF v_project IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM video_jobs WHERE id = v_project AND user_id = p_user) THEN
      v_project := NULL;
    ELSIF NOT v_preview AND (SELECT count(*) FROM video_jobs WHERE user_id = p_user AND (id = v_project OR project_id = v_project)
        AND NOT is_preview AND status <> 'failed') >= 3 THEN
      RETURN jsonb_build_object('ok', false, 'error', 'render_cap');
    END IF;
  END IF;

  v_id := gen_random_uuid();
  v_paid := deduct_credits(p_user, p_credits, 'video_' || (p_job->>'job_type'), 'video_job', v_id, 'video:' || p_user || ':' || p_request);
  IF NOT (v_paid->>'success')::boolean THEN
    RETURN jsonb_build_object('ok', false, 'error', v_paid->>'error', 'balance', v_paid->'balance', 'required', v_paid->'required');
  END IF;

  INSERT INTO video_jobs (id, user_id, job_type, title, status, progress, input_refs, script_id, influencer_id, lip_sync, provider,
    provider_id, quality_tier, credits_estimated, credits_charged, is_preview, project_id, request_id, retake_parent_id)
  VALUES (v_id, p_user, p_job->>'job_type', p_job->>'title', 'queued', 0, coalesce(p_job->'input_refs', '{}'), nullif(p_job->>'script_id','')::uuid,
    nullif(p_job->>'influencer_id','')::uuid, coalesce((p_job->>'lip_sync')::boolean, false), 'lovable-ai', nullif(p_job->>'provider_id','')::uuid,
    p_job->>'quality_tier', p_credits, p_credits, v_preview, v_project, p_request, nullif(p_job->>'retake_parent_id','')::uuid);

  INSERT INTO render_jobs (user_id, video_job_id, type, status, progress, clip_index, clip_path, params, provider_name, provider_model, quality_tier, is_preview, aspect_ratio)
  SELECT p_user, v_id, c->>'type', CASE WHEN c->>'clip_path' IS NULL THEN 'queued' ELSE 'completed' END,
    CASE WHEN c->>'clip_path' IS NULL THEN 0 ELSE 100 END, (c->>'clip_index')::int, c->>'clip_path', c->'params', 'lovable-ai', c->>'model',
    p_job->>'quality_tier', v_preview, c->>'aspect_ratio'
  FROM jsonb_array_elements(p_clips) c;

  RETURN jsonb_build_object('ok', true, 'id', v_id, 'balance', v_paid->'balance');
END $$;

CREATE OR REPLACE FUNCTION public.claim_render_jobs(p_user uuid DEFAULT NULL, p_max integer DEFAULT 8)
RETURNS SETOF public.render_jobs LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_running integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('render_jobs_queue'));
  SELECT count(*) INTO v_running FROM render_jobs WHERE status IN ('submitting','processing','saving');
  IF v_running >= p_max THEN RETURN; END IF;
  RETURN QUERY
  UPDATE render_jobs r SET status = 'submitting', lease_at = now(), started_at = coalesce(started_at, now())
  WHERE r.id IN (
    SELECT n.id FROM (
      SELECT DISTINCT ON (q.user_id) q.id, q.created_at FROM render_jobs q
      WHERE q.status = 'queued' AND (q.next_retry_at IS NULL OR q.next_retry_at <= now()) AND (p_user IS NULL OR q.user_id = p_user)
        AND NOT EXISTS (SELECT 1 FROM render_jobs a WHERE a.user_id = q.user_id AND a.status IN ('submitting','processing','saving'))
      ORDER BY q.user_id, q.created_at, q.clip_index
    ) n ORDER BY n.created_at LIMIT p_max - v_running
  ) RETURNING r.*;
END $$;

CREATE OR REPLACE FUNCTION public.fail_video_job(p_job uuid, p_error text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_job video_jobs;
BEGIN
  SELECT * INTO v_job FROM video_jobs WHERE id = p_job FOR UPDATE;
  IF NOT FOUND OR v_job.status IN ('completed','failed') THEN RETURN false; END IF;
  UPDATE video_jobs SET status = 'failed', error = p_error WHERE id = p_job;
  UPDATE render_jobs SET status = 'cancelled' WHERE video_job_id = p_job AND status IN ('queued','submitting','processing','saving');
  IF v_job.credits_charged > 0 THEN
    PERFORM refund_credits(v_job.user_id, v_job.credits_charged, 'video_render_failed', 'video_job', p_job);
  END IF;
  RETURN true;
END $$;

REVOKE EXECUTE ON FUNCTION public.start_video_job(uuid, uuid, integer, jsonb, jsonb),
  public.claim_render_jobs(uuid, integer), public.fail_video_job(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_video_job(uuid, uuid, integer, jsonb, jsonb),
  public.claim_render_jobs(uuid, integer), public.fail_video_job(uuid, text) TO service_role;
