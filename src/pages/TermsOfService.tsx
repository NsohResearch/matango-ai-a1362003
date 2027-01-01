import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";

const TermsOfService = () => (
  <>
    <Navbar />
    <main className="min-h-screen bg-background pt-24 px-6">
      <article className="container mx-auto max-w-3xl py-12">
        <h1 className="font-display text-4xl font-bold mb-4">Terms of Service</h1>
        <p className="text-muted-foreground mb-6">Draft updated: January 1, 2027 · Effective date pending approval</p>
        <aside aria-label="Draft terms notice" className="rounded-xl border border-primary/30 bg-primary/5 p-5 mb-8 text-sm leading-relaxed">
          <p className="font-semibold text-foreground">Draft for approval — not yet adopted</p>
          <p className="mt-2 text-muted-foreground">These proposed terms await the owner's approval and legal review. GigBridge, Inc. is the confirmed legal operator, and support@matango.ai is the designated legal, privacy, and deletion contact. Its business address, governing law, and commercial provisions must be confirmed before adoption. This draft does not establish new terms merely by being displayed.</p>
        </aside>
        <nav aria-label="Terms of service sections" className="mb-8 flex flex-wrap gap-x-5 gap-y-3 text-sm text-primary">
          <a href="#meta-terms" className="hover:underline">Meta connections and publishing</a>
          <a href="#content-rights" className="hover:underline">Content rights</a>
          <a href="#termination" className="hover:underline">Disconnection and deletion</a>
          <Link to="/privacy" className="hover:underline">Privacy Policy</Link>
        </nav>
        <div className="space-y-8 text-sm text-muted-foreground leading-relaxed [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-foreground [&_h2]:mb-3 [&_p+p]:mt-3 [&_a]:text-primary [&_a]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2 [&_section]:scroll-mt-28">
          <section>
            <h2>1. Agreement and eligibility</h2>
            <p>When adopted, these terms will govern access to Matango's services at matango.ai. “Matango,” “we,” and “us” refer to GigBridge, Inc., the legal operator of the service. Its business address remains pending owner confirmation. You must be at least 18 and have authority to act for any business, workspace, or social account you use. Any separately signed agreement will control to the extent it expressly overrides these terms.</p>
          </section>
          <section>
            <h2>2. What the service provides</h2>
            <p>Matango is an AI-Amplified Operators engine for brand planning, content generation, video production, campaigns, AAOCrew workflows, content review, scheduling, connected-channel publishing, and available performance reporting. Features depend on your plan, credits, configuration, third-party availability, and permissions. A feature marked unavailable is not included as a working service.</p>
            <p>AAOCrew's external workflow-file handoff requires you to operate the external tool and return finished content. It is not automatic execution inside Muse.ai or another external service. Ka'h phone, calendar, and other business actions require the relevant services to be configured; a persona's availability is not proof that your business's phone line is connected.</p>
          </section>
          <section>
            <h2>3. Accounts and authority</h2>
            <p>You must provide accurate account information, protect your credentials, use appropriate workspace permissions, and promptly report suspected unauthorized access. Only connect social accounts and supply customer information you are authorized to manage. Do not share passwords or access tokens in prompts, support messages, or content.</p>
          </section>
          <section id="meta-terms">
            <h2>4. Meta connections and publishing authorization</h2>
            <p>Facebook Pages and Instagram professional accounts connect through separate sign-ins in Matango's Meta app. Instagram uses Meta's Unified Login and does not require a linked Facebook Page. Connections are optional and are subject to Matango's configuration, Meta review, your permissions, and Meta's own rules.</p>
            <p>By connecting a channel and confirming a publishing instruction, you authorize Matango to use the access granted by Meta to identify the selected channel, submit the approved content and caption, check publishing status, and retrieve available engagement results. This is not unlimited permission to publish unrelated content or read private messages.</p>
            <p>For media posts, review and approve the exact asset in Asset Library, review the caption, channel, and timing in Scheduler, and confirm before scheduling. You remain responsible for the audience, permissions, accuracy, and legality of what is published. Meta must be able to fetch submitted media; do not schedule confidential material for public distribution.</p>
            <p>Scheduled time is a target, not a guaranteed delivery time. Processing delays, limits, expired permissions, rejected formats, outages, or disconnections can delay or prevent a post. If a result is unconfirmed, check the channel before retrying, as Meta may already have published it. Metrics are the results the channel reports, may be delayed or incomplete, and are not guaranteed business outcomes.</p>
            <p>Your use must comply with applicable <a href="https://developers.facebook.com/terms/dfc_platform_terms/" target="_blank" rel="noopener noreferrer">Meta Platform Terms</a> and the rules of Facebook or Instagram. Matango is not endorsed by Meta and cannot guarantee account approval, continued API access, reach, leads, or sales.</p>
          </section>
          <section id="content-rights">
            <h2>5. Your content and the permission to operate it</h2>
            <p>You retain any rights you hold in your uploaded material and outputs. Matango does not claim ownership of your brand assets merely because you use the service. You grant Matango permission to host, process, transform, transmit, and publish material as necessary to carry out your instructions and provide the service.</p>
            <p>You must hold the necessary rights to images, music, voices, likenesses, trademarks, documents, and other material, including permission from people represented where required. Generated content may not be unique, accurate, or eligible for copyright protection; these terms do not guarantee exclusive rights or non-infringement. Review model and external-service restrictions relevant to your use.</p>
          </section>
          <section>
            <h2>6. Acceptable use and business obligations</h2>
            <ul>
              <li>Do not use Matango for unlawful content, fraud, spam, harassment, deceptive impersonation, or attempts to bypass account permissions or platform restrictions.</li>
              <li>Do not use another person's face or voice without the necessary rights, or create exploitative content involving minors. Generated influencer personas must be adults.</li>
              <li>Verify advertising claims, testimonials, prices, professional advice, and factual statements. Add synthetic-content or advertising disclosures when required.</li>
              <li>Obtain the notices and permissions needed for customer data, call recording, outreach, or texting. A connected operator does not replace your legal responsibilities or professional judgment.</li>
            </ul>
          </section>
          <section>
            <h2>7. Subscriptions, credits, and billing</h2>
            <p>The plan, renewal period, setup fees, credits, and charges displayed at checkout or in your applicable agreement govern your purchase. Review the estimate before confirming a chargeable generation. Platform subscriptions and Ka'h subscriptions are separate; cancelling one must not be assumed to cancel the other.</p>
            <p>Use the applicable billing portal to manage a subscription and review the displayed cancellation date. Stopping renewal, pausing an organization, disconnecting a social channel, and requesting data deletion are different actions. Disconnecting a channel does not cancel billing. Failed video jobs are designed to return the associated Matango credits; a credit return is not a cash refund.</p>
            <p>Refund, credit-expiry, tax, and other commercial terms must be confirmed before this draft is adopted. Nothing in these terms excludes refunds or other rights required by applicable law.</p>
          </section>
          <section>
            <h2>8. Privacy and third-party services</h2>
            <p>The <Link to="/privacy">Privacy Policy</Link> describes account information, Meta connections, data use, providers, visitor analytics, and deletion instructions. It is also a draft awaiting approval. Do not upload unnecessary sensitive information or data you are not authorized to provide.</p>
            <p>Lovable Cloud and its AI Gateway support service operation and generation; Stripe supports billing; Meta handles social connections and posts; configured services such as Retell may support calls. External services have their own terms, processing practices, and availability. Matango cannot promise that information sent to them is erased merely because its local copy is removed.</p>
          </section>
          <section id="termination">
            <h2>9. Disconnection, closure, and data deletion</h2>
            <p>To stop channel access, open <Link to="/social-connections">Channels</Link> → select Disconnect for the account → confirm. Waiting posts for that channel are cancelled and stored channel access credentials are deleted. Published posts remain on Facebook or Instagram; remove them on that service if desired. You can also revoke Matango's authorization in the relevant Meta account settings.</p>
            <p>For erasure of Meta-derived records or other personal data, follow the <Link to="/privacy#data-deletion">data deletion instructions in the Privacy Policy</Link>. The request contact is <a href="mailto:support@matango.ai?subject=Matango%20data%20deletion%20request">support@matango.ai</a>. Identify your account and the requested scope; never send credentials. Requests require appropriate identity checks and confirmation of completion or a lawful reason for retaining specific records.</p>
            <p>The separate Account Settings → Danger Zone → Soft Delete Account option disables and hides the organization, removes social connections, and cancels waiting posts. It currently offers restoration within six months and schedules permanent organization deletion one year after soft deletion. That recovery period is not a blanket delay for personal-data or Meta-data erasure requests. Export available records using Security &amp; Data → Export My Data before closing an account.</p>
            <p>Matango may restrict or suspend access for misuse, security risks, non-payment, or legal requirements, subject to applicable law and any controlling agreement. Lawful accounting, dispute, or security records may need separate retention. Account closure does not erase content already published or copies held independently by third parties.</p>
          </section>
          <section>
            <h2>10. Availability and responsibility for outputs</h2>
            <p>The service and generated outputs are provided on an “as available” basis to the extent permitted by law. We do not guarantee uninterrupted operation, error-free outputs, successful publishing, particular performance, or suitability for a regulated purpose. Review every output and do not rely on an operator for emergency services or as a substitute for licensed professional advice.</p>
          </section>
          <section>
            <h2>11. Liability, disputes, and changes</h2>
            <p>Any warranty exclusions, liability limits, dispute procedure, governing law, and venue must be reviewed and approved for the operator's jurisdiction before these terms are adopted. This draft sets no monetary liability cap, arbitration obligation, or waiver of statutory rights. Nothing excludes liability or rights that applicable law does not allow to be excluded.</p>
            <p>An approved version will show its effective date. Material changes will be communicated through the service or another appropriate channel, with consent or notice where required.</p>
          </section>
          <section>
            <h2>12. Contact and approval details</h2>
            <p>Legal operator: GigBridge, Inc. Company email: <a href="mailto:services@gigbridge.pro">services@gigbridge.pro</a>. Legal, privacy, and deletion contact: <a href="mailto:support@matango.ai">support@matango.ai</a>. The business mailing address and the provisions identified above await owner confirmation. You can also visit the <Link to="/support">Support page</Link>.</p>
          </section>
        </div>
      </article>
    </main>
  </>
);

export default TermsOfService;
