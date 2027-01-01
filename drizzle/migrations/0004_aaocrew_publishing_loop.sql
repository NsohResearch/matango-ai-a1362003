-- Approval and origin of library content
ALTER TABLE public.asset_library
  ADD COLUMN review_status text NOT NULL DEFAULT 'needs_review' CHECK (review_status IN ('needs_review','approved','changes_requested')),
  ADD COLUMN review_note text CHECK (char_length(review_note) <= 1000),
  ADD COLUMN reviewed_at timestamptz,
  ADD COLUMN reviewed_by uuid,
  ADD COLUMN workflow_id uuid REFERENCES public.museflow_workflows(id) ON DELETE SET NULL,
  ADD COLUMN source_key text;
CREATE UNIQUE INDEX asset_library_workflow_source_key ON public.asset_library (workflow_id, source_key);
CREATE INDEX asset_library_user_review_idx ON public.asset_library (user_id, review_status);

ALTER TABLE public.video_jobs ADD COLUMN workflow_id uuid REFERENCES public.museflow_workflows(id) ON DELETE SET NULL;
CREATE INDEX video_jobs_workflow_idx ON public.video_jobs (workflow_id);

-- Posts: one parent per piece of content, one social_posts row per channel
ALTER TABLE public.scheduled_posts ALTER COLUMN status SET DEFAULT 'scheduled';
ALTER TABLE public.scheduled_posts
  ADD COLUMN workflow_id uuid REFERENCES public.museflow_workflows(id) ON DELETE SET NULL,
  ADD CONSTRAINT scheduled_posts_status_check CHECK (status IN ('scheduled','publishing','published','partial','failed','cancelled'));
CREATE INDEX scheduled_posts_workflow_idx ON public.scheduled_posts (workflow_id);
CREATE INDEX scheduled_posts_asset_idx ON public.scheduled_posts (asset_id);

ALTER TABLE public.social_posts ALTER COLUMN status SET DEFAULT 'scheduled';
ALTER TABLE public.social_posts
  ADD COLUMN platform text,
  ADD COLUMN scheduled_for timestamptz,
  ADD COLUMN claimed_at timestamptz,
  ADD COLUMN provider_ref text,
  ADD COLUMN permalink text,
  ADD CONSTRAINT social_posts_status_check CHECK (status IN ('scheduled','publishing','processing','published','failed','cancelled')),
  DROP CONSTRAINT social_posts_scheduled_post_id_fkey,
  ADD CONSTRAINT social_posts_scheduled_post_id_fkey FOREIGN KEY (scheduled_post_id) REFERENCES public.scheduled_posts(id) ON DELETE CASCADE;
CREATE INDEX social_posts_due_idx ON public.social_posts (scheduled_for) WHERE status IN ('scheduled','publishing','processing');
CREATE INDEX social_posts_connection_idx ON public.social_posts (connection_id);

-- Channels: only services write them; keys live where no browser can read them
ALTER TABLE public.social_connections ADD COLUMN last_error text;
CREATE UNIQUE INDEX social_connections_account_key ON public.social_connections (user_id, platform, platform_user_id);
COMMENT ON COLUMN public.social_connections.access_token_encrypted IS 'DEPRECATED: replaced by social_connection_tokens';
COMMENT ON COLUMN public.social_connections.refresh_token_encrypted IS 'DEPRECATED: replaced by social_connection_tokens';
COMMENT ON COLUMN public.social_connections.refresh_token IS 'DEPRECATED: replaced by social_connection_tokens';
COMMENT ON COLUMN public.social_connections.expires_at IS 'DEPRECATED: replaced by token_expires_at';

CREATE TABLE public.social_connection_tokens (
  connection_id uuid PRIMARY KEY REFERENCES public.social_connections(id) ON DELETE CASCADE,
  token_ciphertext text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.social_connection_tokens TO service_role;
REVOKE ALL ON public.social_connection_tokens FROM anon, authenticated;
ALTER TABLE public.social_connection_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own social connections" ON public.social_connections;
DROP POLICY IF EXISTS social_connections_delete_own ON public.social_connections;
DROP POLICY IF EXISTS social_connections_insert_own ON public.social_connections;
DROP POLICY IF EXISTS social_connections_update_own ON public.social_connections;
DROP POLICY IF EXISTS "Users manage own social posts" ON public.social_posts;
CREATE POLICY "Owners view their social posts" ON public.social_posts FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Users manage own scheduled posts" ON public.scheduled_posts;
CREATE POLICY "Owners view their scheduled posts" ON public.scheduled_posts FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
REVOKE INSERT, UPDATE, DELETE ON public.social_connections, public.social_posts, public.scheduled_posts FROM anon, authenticated;
GRANT SELECT ON public.social_connections, public.social_posts, public.scheduled_posts TO authenticated;

-- The parent always reflects its channels
CREATE FUNCTION public.sync_scheduled_post() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v record; v_status text;
BEGIN
  SELECT count(*) FILTER (WHERE status <> 'cancelled') AS live,
    count(*) FILTER (WHERE status IN ('publishing','processing')) AS busy,
    count(*) FILTER (WHERE status = 'scheduled') AS waiting,
    count(*) FILTER (WHERE status = 'published') AS done,
    count(*) FILTER (WHERE status = 'failed') AS failed,
    min(published_at) AS published_at,
    (array_agg(error_message ORDER BY created_at) FILTER (WHERE error_message IS NOT NULL AND status IN ('failed','cancelled')))[1] AS error_message
  INTO v FROM social_posts WHERE scheduled_post_id = NEW.scheduled_post_id;
  v_status := CASE WHEN v.live = 0 THEN 'cancelled' WHEN v.busy > 0 THEN 'publishing' WHEN v.waiting > 0 THEN 'scheduled'
    WHEN v.done = v.live THEN 'published' WHEN v.done > 0 THEN 'partial' ELSE 'failed' END;
  UPDATE scheduled_posts SET status = v_status, published_at = v.published_at, error_message = v.error_message
    WHERE id = NEW.scheduled_post_id AND (status, published_at, error_message) IS DISTINCT FROM (v_status, v.published_at, v.error_message);
  RETURN NULL;
END $$;
CREATE TRIGGER sync_scheduled_post AFTER INSERT OR UPDATE OF status ON public.social_posts
  FOR EACH ROW WHEN (NEW.scheduled_post_id IS NOT NULL) EXECUTE FUNCTION public.sync_scheduled_post();

-- Account shutdown cancels the parent, so its waiting channels must stop too
CREATE FUNCTION public.cancel_waiting_channels() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  UPDATE social_posts SET status = 'cancelled' WHERE scheduled_post_id = NEW.id AND status = 'scheduled';
  RETURN NULL;
END $$;
CREATE TRIGGER cancel_waiting_channels AFTER UPDATE OF status ON public.scheduled_posts
  FOR EACH ROW WHEN (NEW.status = 'cancelled' AND OLD.status <> 'cancelled') EXECUTE FUNCTION public.cancel_waiting_channels();

-- Approval belongs to one exact file
CREATE FUNCTION public.guard_asset_review() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.review_status := 'needs_review'; NEW.reviewed_at := NULL; NEW.reviewed_by := NULL;
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.url IS DISTINCT FROM OLD.url THEN NEW.review_status := 'needs_review'; END IF;
    IF NEW.review_status IS DISTINCT FROM OLD.review_status THEN
      NEW.reviewed_at := CASE WHEN NEW.review_status = 'needs_review' THEN NULL ELSE now() END;
      NEW.reviewed_by := CASE WHEN NEW.review_status = 'needs_review' THEN NULL ELSE auth.uid() END;
    ELSE
      NEW.reviewed_at := OLD.reviewed_at; NEW.reviewed_by := OLD.reviewed_by;
    END IF;
    IF NOT (OLD.review_status = 'approved' AND NEW.review_status <> 'approved') THEN RETURN NEW; END IF;
  END IF;
  UPDATE social_posts s SET status = 'cancelled',
      error_message = CASE WHEN TG_OP = 'DELETE' THEN 'Cancelled because the content was deleted.' ELSE 'Cancelled because the content is no longer approved.' END
    FROM scheduled_posts p WHERE p.id = s.scheduled_post_id AND p.asset_id = OLD.id AND s.status = 'scheduled';
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE TRIGGER guard_asset_review BEFORE INSERT OR UPDATE OR DELETE ON public.asset_library
  FOR EACH ROW EXECUTE FUNCTION public.guard_asset_review();

-- Scheduling: every rule is checked here, because the browser can be changed
CREATE FUNCTION public.schedule_content(p_items jsonb, p_connection_ids uuid[], p_campaign_id uuid DEFAULT NULL, p_timezone text DEFAULT 'UTC')
RETURNS SETOF uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_user uuid := auth.uid(); v_item jsonb; v_asset asset_library; v_caption text; v_when timestamptz; v_post uuid;
  v_channels int; v_instagram boolean; v_tags text[];
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Please sign in.'; END IF;
  IF has_role(v_user, 'read_only') THEN RAISE EXCEPTION 'You have read-only access. Ask your administrator to schedule this.'; END IF;
  IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 30 THEN RAISE EXCEPTION 'Choose between 1 and 30 pieces of content.'; END IF;
  SELECT count(*), coalesce(bool_or(platform = 'instagram'), false) INTO v_channels, v_instagram
    FROM social_connections WHERE id = ANY(p_connection_ids) AND user_id = v_user AND is_valid;
  IF v_channels = 0 OR v_channels <> (SELECT count(DISTINCT c) FROM unnest(p_connection_ids) c) THEN RAISE EXCEPTION 'Choose a connected channel. Reconnect any channel that needs attention.'; END IF;
  IF p_campaign_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM unified_campaigns WHERE id = p_campaign_id AND user_id = v_user) THEN RAISE EXCEPTION 'That campaign was not found.'; END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_asset := NULL;
    v_caption := trim(coalesce(v_item->>'caption', ''));
    v_when := (v_item->>'scheduled_for')::timestamptz;
    v_tags := ARRAY(SELECT jsonb_array_elements_text(coalesce(v_item->'hashtags', '[]')));
    IF v_when IS NULL OR v_when < now() - interval '5 minutes' THEN RAISE EXCEPTION 'Choose a date and time in the future.'; END IF;
    IF v_when > now() + interval '1 year' THEN RAISE EXCEPTION 'Posts can be scheduled up to a year ahead.'; END IF;
    IF char_length(v_caption || array_to_string(v_tags, ' ')) > 2150 THEN RAISE EXCEPTION 'Captions and hashtags can be up to 2,150 characters together.'; END IF;
    IF nullif(v_item->>'asset_id', '') IS NOT NULL THEN
      SELECT * INTO v_asset FROM asset_library WHERE id = (v_item->>'asset_id')::uuid AND user_id = v_user FOR SHARE;
      IF v_asset.id IS NULL THEN RAISE EXCEPTION 'That content is no longer in your Asset Library.'; END IF;
      IF v_asset.review_status <> 'approved' THEN RAISE EXCEPTION 'Approve this content in the Asset Library before scheduling it.'; END IF;
      IF v_asset.url IS NULL OR v_asset.url NOT LIKE v_user || '/%' THEN RAISE EXCEPTION 'Linked content cannot be published. Upload the file to the Asset Library first.'; END IF;
      IF v_instagram AND v_asset.type <> 'video' AND v_asset.url !~* '\.jpe?g$' THEN RAISE EXCEPTION 'Instagram only accepts JPG pictures. Upload this picture as a JPG.'; END IF;
    ELSIF v_instagram THEN RAISE EXCEPTION 'Instagram posts need a picture or video.';
    ELSIF v_caption = '' THEN RAISE EXCEPTION 'Choose content or write a caption.';
    END IF;

    INSERT INTO scheduled_posts (user_id, platform, platforms, content, caption, image_url, asset_id, media_object_id, workflow_id, campaign_id, hashtags, scheduled_for, timezone)
    VALUES (v_user, (SELECT min(platform) FROM social_connections WHERE id = ANY(p_connection_ids)),
      ARRAY(SELECT DISTINCT platform FROM social_connections WHERE id = ANY(p_connection_ids) ORDER BY 1),
      v_caption, v_caption, v_asset.url, v_asset.id, v_asset.media_object_id, v_asset.workflow_id, p_campaign_id, v_tags, v_when, p_timezone)
    RETURNING id INTO v_post;
    INSERT INTO social_posts (user_id, scheduled_post_id, connection_id, platform, content, image_url, status, scheduled_for)
    SELECT v_user, v_post, id, platform, v_caption, v_asset.url, 'scheduled', v_when FROM social_connections WHERE id = ANY(p_connection_ids);
    INSERT INTO aao_activity_log (user_id, aao_type, action, description, metadata, status, completed_at)
    VALUES (v_user, 'distribution', 'post.scheduled', 'Scheduled a post for ' || v_channels || ' channel(s)',
      jsonb_build_object('scheduled_post_id', v_post, 'asset_id', v_asset.id, 'workflow_id', v_asset.workflow_id), 'completed', now());
    RETURN NEXT v_post;
  END LOOP;
END $$;

CREATE FUNCTION public.change_scheduled_post(p_id uuid, p_action text, p_when timestamptz DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_user uuid := auth.uid(); v_post scheduled_posts;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Please sign in.'; END IF;
  IF has_role(v_user, 'read_only') THEN RAISE EXCEPTION 'You have read-only access.'; END IF;
  SELECT * INTO v_post FROM scheduled_posts WHERE id = p_id AND user_id = v_user FOR UPDATE;
  IF v_post.id IS NULL THEN RAISE EXCEPTION 'That post was not found.'; END IF;
  PERFORM 1 FROM social_posts WHERE scheduled_post_id = p_id FOR UPDATE;
  IF p_action = 'reschedule' THEN
    IF p_when IS NULL OR p_when < now() - interval '5 minutes' OR p_when > now() + interval '1 year' THEN RAISE EXCEPTION 'Choose a date and time in the future.'; END IF;
    IF EXISTS (SELECT 1 FROM social_posts WHERE scheduled_post_id = p_id AND status <> 'scheduled') THEN RAISE EXCEPTION 'This post can no longer be moved.'; END IF;
    UPDATE social_posts SET scheduled_for = p_when WHERE scheduled_post_id = p_id;
    UPDATE scheduled_posts SET scheduled_for = p_when WHERE id = p_id;
  ELSIF p_action = 'cancel' THEN
    UPDATE social_posts SET status = 'cancelled' WHERE scheduled_post_id = p_id AND status = 'scheduled';
  ELSIF p_action = 'retry' THEN
    IF v_post.image_url IS NOT NULL AND NOT EXISTS (SELECT 1 FROM asset_library WHERE id = v_post.asset_id AND review_status = 'approved') THEN RAISE EXCEPTION 'Approve this content in the Asset Library first.'; END IF;
    IF EXISTS (SELECT 1 FROM social_posts s LEFT JOIN social_connections c ON c.id = s.connection_id WHERE s.scheduled_post_id = p_id AND s.status = 'failed' AND NOT coalesce(c.is_valid, false)) THEN RAISE EXCEPTION 'Reconnect this channel first, then try again.'; END IF;
    UPDATE social_posts SET status = 'scheduled', scheduled_for = now(), error_message = NULL, provider_ref = NULL, claimed_at = NULL, retry_count = 0 WHERE scheduled_post_id = p_id AND status = 'failed';
  ELSIF p_action = 'remove' THEN
    IF EXISTS (SELECT 1 FROM social_posts WHERE scheduled_post_id = p_id AND status IN ('publishing','processing','published')) THEN RAISE EXCEPTION 'Posts that reached a channel stay in your history.'; END IF;
    DELETE FROM scheduled_posts WHERE id = p_id;
  ELSE RAISE EXCEPTION 'Unknown change.';
  END IF;
END $$;

-- The publisher claims each channel once, so nothing is posted twice
CREATE FUNCTION public.claim_due_posts(p_user uuid DEFAULT NULL, p_max int DEFAULT 20)
RETURNS SETOF social_posts LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  UPDATE social_posts SET status = 'failed', error_message = 'We could not confirm whether this was published. Check the channel before trying again.'
    WHERE status = 'publishing' AND claimed_at < now() - interval '15 minutes';
  RETURN QUERY UPDATE social_posts s SET status = 'publishing', claimed_at = now(), retry_count = coalesce(s.retry_count, 0) + 1
    WHERE s.id IN (SELECT q.id FROM social_posts q WHERE (p_user IS NULL OR q.user_id = p_user)
      AND ((q.status = 'scheduled' AND q.scheduled_for <= now()) OR (q.status = 'processing' AND q.claimed_at < now() - interval '20 seconds'))
      ORDER BY q.scheduled_for LIMIT p_max FOR UPDATE SKIP LOCKED)
    RETURNING s.*;
END $$;

-- Stores the newest totals and adds only the increase to today's numbers
CREATE FUNCTION public.record_post_results(p_post uuid, p_metrics jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v social_posts; d_views int; d_likes int; d_comments int; d_shares int; v_row uuid;
BEGIN
  SELECT * INTO v FROM social_posts WHERE id = p_post FOR UPDATE;
  IF v.id IS NULL THEN RETURN; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('analytics:' || v.user_id, 0));
  d_views := greatest(0, coalesce((p_metrics->>'views')::int, 0) - coalesce((v.metrics->>'views')::int, 0));
  d_likes := greatest(0, coalesce((p_metrics->>'likes')::int, 0) - coalesce((v.metrics->>'likes')::int, 0));
  d_comments := greatest(0, coalesce((p_metrics->>'comments')::int, 0) - coalesce((v.metrics->>'comments')::int, 0));
  d_shares := greatest(0, coalesce((p_metrics->>'shares')::int, 0) - coalesce((v.metrics->>'shares')::int, 0));
  UPDATE social_posts SET metrics = coalesce(metrics, '{}') || p_metrics || jsonb_build_object('last_collected', now()) WHERE id = p_post;
  IF d_views + d_likes + d_comments + d_shares = 0 THEN RETURN; END IF;
  SELECT id INTO v_row FROM analytics_data WHERE user_id = v.user_id AND date = CURRENT_DATE AND influencer_id IS NULL LIMIT 1;
  IF v_row IS NULL THEN INSERT INTO analytics_data (user_id, date) VALUES (v.user_id, CURRENT_DATE) RETURNING id INTO v_row; END IF;
  UPDATE analytics_data SET views = coalesce(views,0) + d_views, likes = coalesce(likes,0) + d_likes, comments = coalesce(comments,0) + d_comments, shares = coalesce(shares,0) + d_shares WHERE id = v_row;
  UPDATE analytics_data SET engagement_rate = CASE WHEN views > 0 THEN round((likes + comments + shares)::numeric / views * 100, 2) ELSE 0 END WHERE id = v_row;
END $$;

REVOKE EXECUTE ON FUNCTION public.sync_scheduled_post(), public.cancel_waiting_channels(), public.guard_asset_review(),
  public.claim_due_posts(uuid, int), public.record_post_results(uuid, jsonb),
  public.schedule_content(jsonb, uuid[], uuid, text), public.change_scheduled_post(uuid, text, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_due_posts(uuid, int), public.record_post_results(uuid, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.schedule_content(jsonb, uuid[], uuid, text), public.change_scheduled_post(uuid, text, timestamptz) TO authenticated;

-- What happened to each workflow, seen with the viewer's own access
CREATE VIEW public.workflow_pipeline WITH (security_invoker = true) AS
SELECT w.id AS workflow_id,
  (SELECT count(*) FROM video_jobs j WHERE j.workflow_id = w.id AND j.status IN ('queued','processing'))::int AS making,
  a.total AS assets, a.to_review, a.approved,
  p.scheduled, p.published, p.failed, p.views, p.likes, p.comments, p.shares
FROM museflow_workflows w
CROSS JOIN LATERAL (SELECT count(*)::int AS total, (count(*) FILTER (WHERE review_status = 'needs_review'))::int AS to_review,
  (count(*) FILTER (WHERE review_status = 'approved'))::int AS approved FROM asset_library WHERE workflow_id = w.id) a
CROSS JOIN LATERAL (SELECT (count(*) FILTER (WHERE s.status IN ('scheduled','publishing','processing')))::int AS scheduled,
  (count(*) FILTER (WHERE s.status = 'published'))::int AS published, (count(*) FILTER (WHERE s.status = 'failed'))::int AS failed,
  coalesce(sum((s.metrics->>'views')::int), 0)::int AS views, coalesce(sum((s.metrics->>'likes')::int), 0)::int AS likes,
  coalesce(sum((s.metrics->>'comments')::int), 0)::int AS comments, coalesce(sum((s.metrics->>'shares')::int), 0)::int AS shares
  FROM social_posts s JOIN scheduled_posts sp ON sp.id = s.scheduled_post_id WHERE sp.workflow_id = w.id) p;
REVOKE ALL ON public.workflow_pipeline FROM anon;
GRANT SELECT ON public.workflow_pipeline TO authenticated, service_role;