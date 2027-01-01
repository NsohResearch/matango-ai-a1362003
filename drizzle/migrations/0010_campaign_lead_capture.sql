ALTER TABLE public.landing_pages ADD COLUMN is_published boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX landing_pages_campaign_key ON public.landing_pages(campaign_id) WHERE campaign_id IS NOT NULL;
CREATE INDEX landing_pages_user_idx ON public.landing_pages(user_id);

ALTER TABLE public.leads
  ADD COLUMN campaign_id uuid REFERENCES public.unified_campaigns(id) ON DELETE SET NULL,
  ADD COLUMN landing_page_id uuid REFERENCES public.landing_pages(id) ON DELETE SET NULL,
  ADD COLUMN phone text,
  ADD COLUMN form_answers jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN consented_at timestamptz,
  ADD COLUMN qualified_at timestamptz,
  ADD COLUMN qualification_gaps text[] NOT NULL DEFAULT '{}';
CREATE INDEX leads_campaign_idx ON public.leads(campaign_id, created_at DESC);
CREATE UNIQUE INDEX leads_form_email_key ON public.leads(landing_page_id, lower(email)) WHERE landing_page_id IS NOT NULL;

CREATE TABLE public.crm_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'hubspot' CHECK (provider IN ('hubspot')),
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','sending','sent','failed')),
  external_id text,
  error text,
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (lead_id, provider),
  CHECK (tenant_id = user_id)
);
GRANT SELECT ON public.crm_deliveries TO authenticated;
GRANT ALL ON public.crm_deliveries TO service_role;
ALTER TABLE public.crm_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their CRM deliveries" ON public.crm_deliveries FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE INDEX crm_deliveries_user_idx ON public.crm_deliveries(user_id, created_at DESC);
CREATE INDEX crm_deliveries_due_idx ON public.crm_deliveries(next_attempt_at) WHERE status IN ('waiting','sending');
CREATE TRIGGER update_crm_deliveries_ts BEFORE UPDATE ON public.crm_deliveries FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- A lead may only name a campaign or form belonging to the same owner.
CREATE FUNCTION public.guard_campaign_lead() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.campaign_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM unified_campaigns WHERE id = NEW.campaign_id AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'This campaign belongs to another workspace.' USING ERRCODE = '42501';
  END IF;
  IF NEW.landing_page_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM landing_pages WHERE id = NEW.landing_page_id AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'This form belongs to another workspace.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_campaign_lead BEFORE INSERT OR UPDATE OF campaign_id, landing_page_id, user_id ON public.leads FOR EACH ROW EXECUTE FUNCTION public.guard_campaign_lead();

-- Count new campaign leads, and queue each one for the CRM once it is qualified.
CREATE FUNCTION public.campaign_lead_saved() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.campaign_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    UPDATE unified_campaigns SET leads_count = coalesce(leads_count, 0) + 1 WHERE id = NEW.campaign_id;
    UPDATE landing_pages SET conversions = coalesce(conversions, 0) + 1 WHERE id = NEW.landing_page_id;
  END IF;
  IF NEW.qualified_at IS NOT NULL THEN
    INSERT INTO crm_deliveries (user_id, tenant_id, lead_id) VALUES (NEW.user_id, NEW.user_id, NEW.id) ON CONFLICT (lead_id, provider) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER campaign_lead_saved AFTER INSERT OR UPDATE OF qualified_at ON public.leads FOR EACH ROW EXECUTE FUNCTION public.campaign_lead_saved();
REVOKE ALL ON FUNCTION public.guard_campaign_lead(), public.campaign_lead_saved() FROM PUBLIC, anon, authenticated;