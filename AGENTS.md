# Architecture decisions

- MuseFlow integrates through versioned 26Flow JSON workflow handoffs because the browser extension exposes no public server API; never represent file handoff as automatic Muse.ai execution.
- Ka'h's instructions are assembled only in `supabase/functions/_shared/kahPrompt.ts`, used by both the scenario runner and the live phone agent, so tested behaviour is what answers calls; test results store the prompt's fingerprint and go stale when it changes.
- Ka'h plans live in `operator_subscriptions` and never touch `profiles.plan`; only services holding Stripe-returned data write them, because the platform plan and a Ka'h plan are billed separately on one customer.
- Going live is decided by `_shared/kahReadiness.ts` through the `kah-portal` service, and a database trigger refuses `status = 'live'` from app users, so the rule cannot be skipped from the browser.
- A live call never receives a stand-in tool result as success; unconnected tools return `ok: false`, so Ka'h cannot promise something that did not happen.
