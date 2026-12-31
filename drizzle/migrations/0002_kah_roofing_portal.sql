CREATE TABLE public.operator_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deployment_id uuid NOT NULL UNIQUE REFERENCES public.operator_deployments(id) ON DELETE RESTRICT,
  org_id uuid NOT NULL,
  user_id uuid NOT NULL,
  tier text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  stripe_customer_id text,
  stripe_subscription_id text UNIQUE,
  stripe_checkout_session_id text,
  setup_fee_paid_at timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.operator_subscriptions TO authenticated;
GRANT ALL ON public.operator_subscriptions TO service_role;
ALTER TABLE public.operator_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE INDEX operator_subscriptions_org_idx ON public.operator_subscriptions(org_id);
CREATE INDEX operator_subscriptions_user_idx ON public.operator_subscriptions(user_id);
CREATE POLICY "Business members view Ka'h subscription" ON public.operator_subscriptions
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid())
    OR org_id IN (SELECT organization_id FROM public.memberships WHERE user_id = (select auth.uid()))
    OR (select public.is_admin((select auth.uid()))));
CREATE TRIGGER operator_subscriptions_updated_at BEFORE UPDATE ON public.operator_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.operator_test_runs
  ADD COLUMN source text NOT NULL DEFAULT 'manual',
  ADD COLUMN checks jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN tool_calls jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN prompt_fingerprint text;
CREATE INDEX operator_test_runs_latest_idx ON public.operator_test_runs(deployment_id, source, created_at DESC);

DROP POLICY "own test runs insert" ON public.operator_test_runs;
DROP POLICY "own test runs update" ON public.operator_test_runs;
DROP POLICY "own test runs delete" ON public.operator_test_runs;
CREATE POLICY "own manual test runs insert" ON public.operator_test_runs FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) AND source = 'manual'
    AND deployment_id IN (SELECT id FROM public.operator_deployments WHERE user_id = (select auth.uid())));
CREATE POLICY "own manual test runs update" ON public.operator_test_runs FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()) AND source = 'manual')
  WITH CHECK (user_id = (select auth.uid()) AND source = 'manual'
    AND deployment_id IN (SELECT id FROM public.operator_deployments WHERE user_id = (select auth.uid())));
CREATE POLICY "own manual test runs delete" ON public.operator_test_runs FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()) AND source = 'manual');

DROP POLICY "Users manage own knowledge" ON public.operator_knowledge_docs;
CREATE POLICY "Users manage own knowledge" ON public.operator_knowledge_docs FOR ALL TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid())
    AND deployment_id IN (SELECT id FROM public.operator_deployments WHERE user_id = (select auth.uid())));

DROP POLICY "Users manage own deployments" ON public.operator_deployments;
CREATE POLICY "Users manage own deployments" ON public.operator_deployments FOR ALL TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid())
    AND (org_id = (select auth.uid())
      OR org_id IN (SELECT id FROM public.organizations WHERE owner_id = (select auth.uid()))));

-- App users may never put Ka'h live or point a workspace at a phone agent or
-- calendar themselves; the kah-portal service does this after its checks.
CREATE OR REPLACE FUNCTION public.guard_operator_deployment()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  k text;
BEGIN
  IF coalesce(auth.role(), '') NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;
  IF NEW.status = 'live' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'live') THEN
    RAISE EXCEPTION 'Ka''h can only go live after the go-live checks pass';
  END IF;
  FOREACH k IN ARRAY ARRAY['retell_agent_id', 'retell_llm_id', 'calendar_id'] LOOP
    IF TG_OP = 'UPDATE' AND OLD.config ? k THEN
      NEW.config := jsonb_set(NEW.config, ARRAY[k], OLD.config -> k);
    ELSE
      NEW.config := NEW.config - k;
    END IF;
  END LOOP;
  IF TG_OP = 'UPDATE' THEN
    NEW.org_id := OLD.org_id;
    NEW.user_id := OLD.user_id;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_operator_deployment BEFORE INSERT OR UPDATE ON public.operator_deployments
  FOR EACH ROW EXECUTE FUNCTION public.guard_operator_deployment();