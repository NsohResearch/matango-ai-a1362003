import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";

const PrivacyPolicy = () => (
  <>
    <Navbar />
    <main className="min-h-screen bg-background pt-24 px-6">
      <article className="container mx-auto max-w-3xl py-12">
        <h1 className="font-display text-4xl font-bold mb-4">Privacy Policy</h1>
        <p className="text-muted-foreground mb-6">Draft updated: January 1, 2027 · Effective date pending approval</p>
        <aside aria-label="Draft policy notice" className="rounded-xl border border-primary/30 bg-primary/5 p-5 mb-8 text-sm leading-relaxed">
          <p className="font-semibold text-foreground">Draft for approval — not yet adopted</p>
          <p className="mt-2 text-muted-foreground">This proposed revision is awaiting the owner's approval and legal review. GigBridge, Inc. is the confirmed legal operator, and support@matango.ai is the designated privacy and deletion contact. Its business address and retention arrangements must be confirmed before this revision becomes effective. It is not a statement of legal compliance or Meta approval.</p>
        </aside>
        <nav aria-label="Privacy policy sections" className="mb-8 flex flex-wrap gap-x-5 gap-y-3 text-sm text-primary">
          <a href="#meta-connections" className="hover:underline">Meta connections</a>
          <a href="#visitor-analytics" className="hover:underline">Visitor analytics</a>
          <a href="#data-deletion" className="hover:underline">Data deletion instructions</a>
          <Link to="/terms" className="hover:underline">Terms of Service</Link>
        </nav>
        <div className="space-y-8 text-sm text-muted-foreground leading-relaxed [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-foreground [&_h2]:mb-3 [&_p+p]:mt-3 [&_a]:text-primary [&_a]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-2 [&_section]:scroll-mt-28">
          <section>
            <h2>1. Scope and responsibility</h2>
            <p>This policy describes how GigBridge, Inc., the legal operator of Matango, handles information through matango.ai, including The System, AAOCrew, Asset Library, Scheduler, and Ka'h. References to “Matango,” “we,” and “us” mean GigBridge, Inc. Its business address remains pending owner confirmation in this draft.</p>
            <p>For account administration and operating the service, Matango determines how information is used. When a business supplies customer, lead, employee, or caller information for its own workflows, that business determines the purpose of that processing and is responsible for its own notices, permissions, and lawful instructions.</p>
          </section>
          <section>
            <h2>2. Information handled by the service</h2>
            <ul>
              <li>Account and business information: name, email, profile, organization details, preferences, role information, and support correspondence.</li>
              <li>Content and workflow information: brand instructions, uploaded documents, images, videos, audio, scripts, prompts, campaigns, approvals, schedules, and generated outputs.</li>
              <li>Operational information: credit usage, subscription and payment references, service errors, activity records, and security or administrative logs.</li>
              <li>Business contacts and calls, when those features are used: lead details, appointment information, call records, transcripts, summaries, and recording references.</li>
              <li>Connected channel information and publishing results, as described below.</li>
            </ul>
          </section>
          <section id="meta-connections">
            <h2>3. Facebook and Instagram account connections</h2>
            <p>Connecting a channel is optional. Instagram professional accounts (Business or Creator) use Meta's Unified Login, with Instagram or Facebook sign-in; a Facebook Page is not required for that Instagram connection. Facebook Pages have a separate Facebook sign-in. Connections depend on Matango's Meta app being configured, the permissions granted, and any required Meta review.</p>
            <p>You authenticate with Meta, not by giving Matango your Facebook or Instagram password. Meta returns access credentials and the accounts you authorize. Matango stores channel identifiers, Page names or Instagram usernames, granted permissions, connection validity and error information, and encrypted access credentials used by the publishing service.</p>
            <p>Permissions support identifying accounts you share, publishing to selected channels, and reading available engagement and insights. For Instagram, these cover account information, content publishing, and insights. For Facebook Pages, these cover listing Pages, reading engagement, managing posts, reading insights, and business access needed by the connection. The Meta consent screen shows the requested access.</p>
            <p>Matango sends Meta your selected account identifier, approved picture or video (or a fetchable media link), caption, hashtags, and publishing requests. Meta needs access to the submitted media to process it. Matango stores returned post identifiers, links, processing status and errors, and available aggregate results such as views, reach, likes, comment counts, shares, and saves. This publishing integration does not request direct-message access or import the text of private messages.</p>
            <p>We use this information to connect channels, carry out your publishing instructions, diagnose failures, and show results in Scheduler, AAOCrew, and Analytics. Access credentials are not displayed to other customers or used as content-generation inputs. This draft proposes that Meta connection data will not be sold or used for unrelated advertising.</p>
            <p>Meta independently handles information on its services under <a href="https://www.facebook.com/privacy/policy/" target="_blank" rel="noopener noreferrer">Meta's Privacy Policy</a>. A published post may be visible to the audience permitted by the channel and Meta's settings; Matango cannot make publicly published content private merely by deleting its local record.</p>
          </section>
          <section>
            <h2>4. Purposes and grounds for processing</h2>
            <p>We use information to provide requested features, maintain accounts, process subscriptions and credits, support customers, prevent misuse, secure the service, and meet legal obligations. Where applicable, grounds for processing include performing our agreement with you, legitimate interests in operating and protecting the service, legal obligations, and consent where required. You may withdraw consent for an optional connection by disconnecting it; this does not undo processing already carried out.</p>
          </section>
          <section>
            <h2>5. Providers, generation, and external content</h2>
            <p>Lovable Cloud provides hosting, account authentication, stored application records, and file storage. Prompts and the images, audio, documents, or other references needed for a generation request pass through Lovable's AI Gateway to the selected model provider. Do not submit secrets or unnecessary sensitive personal information in prompts or media. We have not verified every model provider's retention or training terms; no universal zero-retention or no-training guarantee is made by this draft.</p>
            <p>Stripe receives payment and billing details through its checkout and customer portal. Matango keeps subscription, transaction-reference, and payment-status information; it does not collect your full card number through its own forms. See <a href="https://stripe.com/privacy" target="_blank" rel="noopener noreferrer">Stripe's Privacy Policy</a>.</p>
            <p>If a business enables Ka'h voice calls through Retell, the instructions and call information necessary to operate that service are sent to Retell, and call records may be returned to Matango. See <a href="https://www.retellai.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer">Retell's Privacy Policy</a>. The business must provide appropriate notices and obtain any permissions required for recording, calling, or texting. Calendar or other tools receive relevant information only when configured and used.</p>
            <p>AAOCrew can export workflow files for an external tool you choose to run. Exporting and uploading those files outside Matango is your action, not automatic execution by Matango. Opening a linked asset or playing media hosted elsewhere sends a request to that host, which can receive ordinary request information such as your IP address. That host's privacy terms apply. We may also disclose information when legally required or necessary to protect rights and security.</p>
          </section>
          <section id="visitor-analytics">
            <h2>6. Visitor analytics</h2>
            <p>On our published site, Lovable records the pages visited, where visitors came from, their country, browser, operating system and device type, how long they stay, how fast pages load, errors, and clicks on buttons and links. The editor preview is not counted.</p>
            <p>Lovable's visitor analytics uses no cookies, stores nothing on the visitor's device, does not keep IP addresses, and does not identify visitors. Lovable collects this data for us. <a href="https://lovable.dev/privacy" target="_blank" rel="noopener noreferrer">Lovable's privacy policy</a> explains how it handles it. Detailed data is kept for 90 days and daily summaries for a year.</p>
            <p>We record clicks and other actions for every visitor, unless your browser sends a Global Privacy Control signal.</p>
            <p>We count basic visit statistics for every visitor: pages visited, time on page, page speed and errors. This uses no cookies and doesn't identify you. This visitor counting is separate from the account, payment, content, and connected-channel information described elsewhere in this policy.</p>
          </section>
          <section>
            <h2>7. Necessary cookies and browser storage</h2>
            <p>Our hosting provider sets one strictly necessary cookie. It makes sure every page you load comes from the same version of the site. It holds no information about you and expires within 7 days.</p>
            <p>Matango also uses browser storage for your signed-in session, display theme, language preference, and temporary sign-in destination. Signing in through an external provider opens that provider's service, where its own cookies and privacy policy apply. Disabling necessary storage may prevent sign-in or preferences from working.</p>
          </section>
          <section>
            <h2>8. Security, retention, and international processing</h2>
            <p>Matango uses account access controls and scoped access to application records and files. Meta access credentials are encrypted and handled by the publishing service. No system can guarantee absolute security.</p>
            <p>Account content, workflow records, and publishing history are retained to operate the service until removed or addressed through a deletion request. Disconnecting deletes the stored channel connection and its access credentials, but does not by itself erase all publishing history, uploaded assets, or content at Meta.</p>
            <p>The separate Soft Delete Account feature currently offers a six-month restore window and schedules permanent organization deletion one year after soft deletion. It is not the same as a request to erase personal or Meta-derived data. A request for such erasure must be reviewed separately rather than automatically placed in that one-year queue.</p>
            <p>Some information may need to remain for legal, accounting, dispute, or security purposes. Provider copies and backups may follow separate retention arrangements. Exact schedules, processing locations, and applicable international-transfer safeguards must be confirmed before this draft is adopted; no specific storage country is promised here.</p>
          </section>
          <section id="data-deletion">
            <h2>9. Data deletion instructions — including Meta data</h2>
            <ol>
              <li><strong className="text-foreground">Stop future publishing:</strong> sign in, open <Link to="/social-connections">Channels</Link>, find the Facebook Page or Instagram account, select Disconnect, and confirm. Waiting posts for that channel are cancelled and the stored connection and access credentials are removed. Posts already published remain on Meta.</li>
              <li><strong className="text-foreground">Revoke Meta access:</strong> you may also remove Matango through the app, website, or business-integration settings available in your Facebook or Instagram account. Removing access at Meta does not itself confirm deletion of copies already held by Matango.</li>
              <li><strong className="text-foreground">Request deletion of stored data:</strong> email <a href="mailto:support@matango.ai?subject=Matango%20Meta%20data%20deletion%20request">support@matango.ai</a> with the subject “Matango Meta data deletion request” (or “Matango personal data deletion request”). Give your Matango account email, channel name or identifier, and whether you want Meta-derived connection and results data or all personal data deleted. Do not send passwords, access tokens, or card details. If you cannot sign in, you can still make the request by email.</li>
              <li><strong className="text-foreground">Verification and response:</strong> the team may request proportionate proof that you own the account or are authorized to act. This draft proposes acknowledgement, deletion of applicable records, and confirmation or an explanation of any lawful exception within the time required by applicable law and Meta's requirements. Submitting a request is not confirmation that deletion has finished.</li>
              <li><strong className="text-foreground">Remove published content separately:</strong> delete the post in Facebook or Instagram if you also want it removed there. Local deletion does not remove copies held by Meta, viewers, or other third parties.</li>
            </ol>
            <p>Use support@matango.ai for privacy and deletion requests. The in-app Disconnect control removes stored channel access, but is not a request to erase all stored data. This page provides deletion instructions; it does not claim that an automatic Meta deletion callback or request-status portal has been implemented.</p>
            <p>To use the separate account-closure option, open <Link to="/account-settings">Account Settings</Link> → Danger Zone → Soft Delete Account → Delete and follow the confirmation instructions. Export available account records first through Security &amp; Data → Export My Data. An export is not a deletion request.</p>
          </section>
          <section>
            <h2>10. Your choices and rights</h2>
            <p>Depending on your location, you may request access, correction, deletion, a copy of your information, restriction, or objection to certain processing, withdraw consent, and raise a concern with a relevant supervisory authority. Contact us to make a request or to ask which rights apply. Workspace administrators should coordinate requests involving business-owned records. Our business service is intended for adults, not children under 18.</p>
          </section>
          <section>
            <h2>11. Changes and contact</h2>
            <p>When approved, this revision will receive an effective date. Future material changes will be described on this page and, where appropriate, notified through the service.</p>
            <p>Legal operator: GigBridge, Inc. Company email: <a href="mailto:services@gigbridge.pro">services@gigbridge.pro</a>. Privacy and deletion contact: <a href="mailto:support@matango.ai">support@matango.ai</a>. The business mailing address is awaiting owner confirmation. See also our <Link to="/terms">Terms of Service</Link> and <Link to="/support">Support page</Link>.</p>
          </section>
        </div>
      </article>
    </main>
  </>
);

export default PrivacyPolicy;
