// The roofing portal's trusted side: what is left before go-live, checkout for
// a Ka'h plan, and switching Ka'h on and off.
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.25.76";
import { promptFingerprint } from "../_shared/kahPrompt.ts";
import { evaluateReadiness, PAID_STATUSES } from "../_shared/kahReadiness.ts";
import { audit, KAH_PLANS, recordKahSubscription, requestConnection } from "../_shared/kahBilling.ts";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("status"), deployment_id: z.string().uuid() }),
  z.object({ action: z.literal("checkout"), deployment_id: z.string().uuid(), tier: z.enum(["solo", "crew", "fleet"]) }),
  z.object({ action: z.literal("go_live"), deployment_id: z.string().uuid() }),
  z.object({ action: z.literal("pause"), deployment_id: z.string().uuid() }),
]);

// Payments always return to the published site, never to a preview.
const ORIGIN = "https://matango.ai";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const { data: claims } = await admin.auth.getClaims(token);
    const userId = claims?.claims?.sub;
    const email = claims?.claims?.email as string | undefined;
    if (!userId || !email) return json({ error: "Please sign in first." }, 401);

    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
    const body = parsed.data;

    const { data: dep } = await admin.from("operator_deployments").select("*").eq("id", body.deployment_id).maybeSingle();
    if (!dep || dep.user_id !== userId) return json({ error: "Workspace not found." }, 404);

    if (body.action === "pause") {
      const { error } = await admin.from("operator_deployments").update({ status: "paused" }).eq("id", dep.id);
      if (error) throw error;
      await audit(admin, userId, "kah_paused", dep.id);
      return json({ status: "paused" });
    }

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", { apiVersion: "2025-08-27.basil" });
    const subscription = await refreshSubscription(admin, stripe, dep.id);
    const readiness = await loadReadiness(admin, dep, subscription);

    if (body.action === "status") {
      if (readiness.needsConnecting) await requestConnection(admin, dep);
      const { data: fresh } = await admin.from("operator_deployments").select("status").eq("id", dep.id).single();
      return json({ ...readiness, status: fresh?.status ?? dep.status, subscription: publicSubscription(subscription) });
    }

    if (body.action === "go_live") {
      if (!readiness.ready) {
        return json({ error: "Ka'h can't go live yet.", blockers: readiness.items.filter((i) => !i.ok) }, 409);
      }
      const { error } = await admin.from("operator_deployments").update({ status: "live" }).eq("id", dep.id);
      if (error) throw error;
      await audit(admin, userId, "kah_went_live", dep.id);
      return json({ status: "live" });
    }

    // checkout
    if (subscription && PAID_STATUSES.includes(subscription.status)) return json({ error: "This business already has a Ka'h plan." }, 409);
    if (!readiness.canPay) return json({ error: "Payment opens once your setup is finished and Matango has connected your phone line, calendar and texting." }, 409);

    const plan = KAH_PLANS[body.tier];
    // Reuse a payment page that is still open, so two clicks can't start two plans.
    if (subscription?.stripe_checkout_session_id) {
      const open = await stripe.checkout.sessions.retrieve(subscription.stripe_checkout_session_id);
      if (open.status === "open") {
        if (subscription.tier === body.tier && open.url) return json({ url: open.url });
        await stripe.checkout.sessions.expire(open.id);
      }
    }

    const chargeSetup = !!plan.setupPriceId && !subscription?.setup_fee_paid_at;
    const customers = await stripe.customers.list({ email, limit: 1 });
    const customer = customers.data[0]?.id;
    const metadata = { deployment_id: dep.id, kah_tier: body.tier, setup_included: String(chargeSetup) };
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      ...(customer ? { customer } : { customer_email: email }),
      client_reference_id: dep.id,
      line_items: [
        { price: plan.priceId, quantity: 1 },
        // A one-time price on a subscription checkout is added to the first invoice only.
        ...(chargeSetup ? [{ price: plan.setupPriceId!, quantity: 1 }] : []),
      ],
      metadata,
      subscription_data: { metadata },
      success_url: `${ORIGIN}/portal/roofing?step=launch&checkout=success`,
      cancel_url: `${ORIGIN}/portal/roofing?step=pay&checkout=cancel&plan=${body.tier}`,
    });

    const { error } = await admin.from("operator_subscriptions").upsert({
      deployment_id: dep.id, org_id: dep.org_id, user_id: userId, tier: body.tier, status: "pending", stripe_checkout_session_id: session.id,
    }, { onConflict: "deployment_id" });
    if (error) {
      await stripe.checkout.sessions.expire(session.id);
      throw error;
    }
    return json({ url: session.url });
  } catch (e) {
    console.error("[KAH-PORTAL]", e);
    return json({ error: "Something went wrong on our side. Please try again." }, 500);
  }
});

/** Asks Stripe for the truth, so a payment counts even if a notification never arrives. */
async function refreshSubscription(admin: any, stripe: Stripe, deploymentId: string) {
  const { data: row, error } = await admin.from("operator_subscriptions").select("*").eq("deployment_id", deploymentId).maybeSingle();
  if (error) throw error;
  if (!row) return null;
  if (row.stripe_checkout_session_id && (row.status === "pending" || !row.stripe_subscription_id)) {
    const session = await stripe.checkout.sessions.retrieve(row.stripe_checkout_session_id, { expand: ["subscription"] });
    if (session.metadata?.deployment_id !== deploymentId || session.status !== "complete" || !session.subscription) return row;
    const setupPaid = session.payment_status === "paid" && session.metadata?.setup_included === "true";
    return await recordKahSubscription(admin, session.subscription, { setupPaid }) ?? row;
  }
  if (row.stripe_subscription_id) {
    const sub = await stripe.subscriptions.retrieve(row.stripe_subscription_id);
    return await recordKahSubscription(admin, sub) ?? row;
  }
  return row;
}

async function loadReadiness(admin: any, dep: any, subscription: any) {
  const [docs, runs] = await Promise.all([
    admin.from("operator_knowledge_docs").select("category,doc_type,title,content,question,answer,status").eq("deployment_id", dep.id),
    admin.from("operator_test_runs").select("scenario_id,status,prompt_fingerprint").eq("deployment_id", dep.id)
      .eq("source", "automatic").neq("status", "running").order("created_at", { ascending: false }).limit(200),
  ]);
  if (docs.error) throw docs.error;
  if (runs.error) throw runs.error;

  const agentId = dep.config?.retell_agent_id;
  const retellKey = Deno.env.get("RETELL_API_KEY");
  return evaluateReadiness({
    docs: docs.data ?? [],
    packConfirmedAt: dep.config?.pack_confirmed_at ?? null,
    zips: dep.service_area_zips ?? [],
    emergencyNumber: dep.config?.handoff?.emergency_transfer_number || null,
    fingerprint: await promptFingerprint(dep, docs.data ?? []),
    runs: runs.data ?? [],
    subscription,
    setupFeeRequired: !!KAH_PLANS[subscription?.tier ?? "crew"]?.setupPriceId,
    connections: {
      voice: !!retellKey && !!agentId,
      phoneNumber: !!retellKey && !!agentId && await numberAnswersWith(retellKey, dep.phone_number, agentId),
      calendar: !!dep.config?.calendar_id && !!Deno.env.get("GOOGLE_CALENDAR_API_KEY"),
      // operator-tool-call has no real texting service yet; switch this on with it.
      texting: false,
    },
  });
}

/** The number is only ready when the phone service really sends its calls to this Ka'h. */
async function numberAnswersWith(key: string, number: string | null, agentId: string) {
  if (!number) return false;
  const res = await fetch(`https://api.retellai.com/get-phone-number/${encodeURIComponent(number)}`, { headers: { Authorization: `Bearer ${key}` } });
  if (!res.ok) return false;
  const n = await res.json();
  return n.inbound_agent_id === agentId || (n.inbound_agents ?? []).some((a: any) => a.agent_id === agentId);
}

function publicSubscription(s: any) {
  return s && { tier: s.tier, status: s.status, setup_fee_paid_at: s.setup_fee_paid_at, current_period_end: s.current_period_end, cancel_at_period_end: s.cancel_at_period_end };
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
