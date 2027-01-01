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
- Content moves one way: AAOCrew workflow → `asset_library` (approval) → `scheduled_posts` → one `social_posts` row per channel → results in `workflow_pipeline`; posts are created and changed only through the `schedule_content` and `change_scheduled_post` database functions, so unapproved content cannot be published from the browser.
- Instagram and Facebook Pages use separate sign-in configurations in one Meta app (Instagram through Unified Login), because Meta offers Instagram login only to a configuration without Pages; permissions come from the configuration, never a scope list.
- Channel requests live only in `supabase/functions/_shared/channels.ts`; channel keys are encrypted in `social_connection_tokens`, readable only by services, because browser-readable keys would let anyone post as the customer.
- A post is claimed once before publishing, and an unclear answer is reported as unconfirmed instead of retried, because a retry could post twice.

- Content Studio keeps source recordings in the private `content-studio` bucket and all new project/processing rows owner-scoped to a personal workspace (`tenant_id = user_id`); never infer shared organization access, because this release records on one device and does not implement guest rooms or shared studio workspaces.
- Content Studio AI actions run through the authenticated `content-studio` service and a single-flight, credit-charged processing record; browser media edits use Mediabunny with registered MP3/AAC encoders and save only user-selected outputs to Asset Library, because long media work must not be replayed or lose audio silently.
