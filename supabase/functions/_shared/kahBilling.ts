// Ka'h plans are separate from Matango's platform plans. This file knows the
// Ka'h prices and records what Stripe says about them.

export interface KahPlan { priceId: string; setupPriceId?: string }

// Mirrors src/config/kahTiers.ts; src/test/kah-portal.test.ts keeps them equal.
export const KAH_PLANS: Record<string, KahPlan> = {
  solo: { priceId: "price_1Ta7jYDcq9WDEzjkLxqm3CbV" },
  crew: { priceId: "price_1Ta7jaDcq9WDEzjkrH57nQAd", setupPriceId: "price_1Ta7jdDcq9WDEzjkpXd0SgmR" },
  fleet: { priceId: "price_1Ta7jbDcq9WDEzjkMwJ9leiR", setupPriceId: "price_1Ta7jeDcq9WDEzjkHqJK4Db1" },
};

export const PLATFORM_PRODUCTS: Record<string, string> = {
  prod_TyZk4lrpOZD0eE: "basic",
  prod_TyZkDIfLRosrEY: "agency",
};

/** The platform plan a subscription buys, or null for Ka'h plans and anything else. */
export function platformPlan(sub: any): string | null {
  return PLATFORM_PRODUCTS[sub?.items?.data?.[0]?.price?.product as string] ?? null;
}

/** True for anything this app sold: a platform plan or a Ka'h plan. */
export function isMatangoSubscription(sub: any): boolean {
  return !!platformPlan(sub) || !!sub?.metadata?.deployment_id;
}

const LIVE_OK = ["active", "trialing", "past_due"];

/** Stores Stripe's view of a Ka'h subscription. Never call with data Stripe did not return. */
export async function recordKahSubscription(admin: any, sub: any, opts: { setupPaid?: boolean } = {}) {
  const deploymentId = sub.metadata?.deployment_id;
  if (!deploymentId) return null;
  const { data: row } = await admin.from("operator_subscriptions").select("*").eq("deployment_id", deploymentId).maybeSingle();
  if (!row) return null;
  // A late event about an older, ended subscription must not replace a newer one.
  if (row.stripe_subscription_id && row.stripe_subscription_id !== sub.id && !LIVE_OK.includes(sub.status)) return row;

  const wasPaid = LIVE_OK.includes(row.status);
  const isPaid = LIVE_OK.includes(sub.status);
  const end = sub.items?.data?.[0]?.current_period_end ?? sub.current_period_end;
  const { data: saved, error } = await admin.from("operator_subscriptions").update({
    status: sub.status,
    stripe_subscription_id: sub.id,
    stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer?.id,
    current_period_end: end ? new Date(end * 1000).toISOString() : null,
    cancel_at_period_end: !!sub.cancel_at_period_end,
    ...(opts.setupPaid && !row.setup_fee_paid_at ? { setup_fee_paid_at: new Date().toISOString() } : {}),
  }).eq("id", row.id).select("*").single();
  if (error) throw error;

  if (wasPaid !== isPaid) {
    await audit(admin, row.user_id, isPaid ? "kah_plan_activated" : "kah_plan_ended", deploymentId, { tier: row.tier, status: sub.status });
    // Ka'h stops answering when the plan ends.
    if (!isPaid) await admin.from("operator_deployments").update({ status: "paused" }).eq("id", deploymentId).eq("status", "live");
  }
  return saved;
}

export async function audit(admin: any, userId: string, action: string, deploymentId: string, details: unknown = {}) {
  const { error } = await admin.from("admin_audit_log").insert({
    admin_id: userId, action, target_type: "operator_deployment", target_id: deploymentId, details,
  });
  if (error) console.error("[KAH] audit write failed", error.message);
}

/** Tells Matango staff, once per business, that its phone line is ready to be connected. */
export async function requestConnection(admin: any, dep: any) {
  if (dep.config?.connect_requested_at) return;
  const { data: staff } = await admin.from("user_roles").select("user_id").in("role", ["admin", "super_admin"]);
  const ids = [...new Set((staff ?? []).map((s: any) => s.user_id))];
  if (!ids.length) return;
  const { error } = await admin.from("notifications").insert(ids.map((user_id) => ({
    user_id, type: "operator", title: "Ka'h customer ready to connect",
    message: `${dep.display_name} passed its test calls. Connect its phone line, calendar and texting so it can pay and go live.`,
  })));
  if (error) { console.error("[KAH] staff notice failed", error.message); return; }
  await admin.from("operator_deployments").update({ config: { ...dep.config, connect_requested_at: new Date().toISOString() } }).eq("id", dep.id);
}
