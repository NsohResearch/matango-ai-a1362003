# Architecture decisions

- AAOCrew integrates through versioned 26Flow JSON workflow handoffs because the browser extension exposes no public server API; retain legacy table names and external format identifiers for compatibility; never represent file handoff as automatic Muse.ai execution.
- Ka'h's instructions are assembled only in `supabase/functions/_shared/kahPrompt.ts`, used by both the scenario runner and the live phone agent, so tested behaviour is what answers calls; test results store the prompt's fingerprint and go stale when it changes.
- Ka'h plans live in `operator_subscriptions` and never touch `profiles.plan`; only services holding Stripe-returned data write them, because the platform plan and a Ka'h plan are billed separately on one customer.
- Going live is decided by `_shared/kahReadiness.ts` through the `kah-portal` service, and a database trigger refuses `status = 'live'` from app users, so the rule cannot be skipped from the browser.
- A live call never receives a stand-in tool result as success; unconnected tools return `ok: false`, so Ka'h cannot promise something that did not happen.
- Video runs only on the Lovable AI Gateway through `_shared/videoEngine.ts`, a claimed-row queue advanced by the open page and a scheduled check, because renders outlast one request and a clip must never be submitted (and billed) twice.
- Video models, clip planning and prices live only in `supabase/functions/_shared/videoPlan.ts` and `credits.ts`, imported by both app and service, so the price shown is the price charged.
- Clips are joined, cropped and given soundtracks by rewriting MP4 packets in `_shared/videoFiles.ts`, never by re-encoding, because edge functions have no video encoder; joined clips must come from the same model and resolution.
- Credits, plan and video rows are written only by services (database guards refuse the browser), because each video spends the platform's own AI balance.
