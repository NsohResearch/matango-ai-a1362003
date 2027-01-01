import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { I18nProvider } from "@/lib/i18n/context";
import { ThemeProvider } from "@/hooks/useTheme";
import ProtectedRoute from "@/components/ProtectedRoute";
import AdminRoute from "@/components/AdminRoute";
import ErrorBoundary from "@/components/ErrorBoundary";
import KahChatWidget from "@/components/KahChatWidget";
import { useBrandingBootstrap } from "@/hooks/useBrandingBootstrap";
import { useIdleTimeout } from "@/hooks/useIdleTimeout";
import { useAuth } from "@/hooks/useAuth";
import IdleWarningDialog from "@/components/IdleWarningDialog";
import Index from "./pages/Index";
import OnboardingProfile from "./pages/OnboardingProfile";
import NotFound from "./pages/NotFound";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import About from "./pages/About";
import Pricing from "./pages/Pricing";
import Support from "./pages/Support";
import Investors from "./pages/Investors";
import Contact from "./pages/Contact";
import MeetKah from "./pages/MeetKah";
import Personas from "./pages/Personas";
import PersonaDetail from "./pages/PersonaDetail";
import Industries from "./pages/Industries";
import IndustryDetail from "./pages/IndustryDetail";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import TermsOfService from "./pages/TermsOfService";
import {
  BrandBrain, InfluencerStudio, VideoStudio, VideoStudioPro,
  CampaignFactory, Campaigns, CampaignDetail, Schedule,
  AnalyticsHub, ABTesting, Templates, TemplateMarketplace,
  Leads, SocialConnections, SocialCallback, VideoScripts, Brands, WhiteLabel,
  Team, Notifications, AccountSettings, CreateInfluencer,
  CreateInfluencerPro, GenerationWorkspace, Chat, Discover,
  InfluencerDetail, AAOGlossary, AAOStudioPage, AIProvidersPage,
  UsageAnalyticsPage, AssetLibrary, StoryStudio, BulkCreate,
  AdminOverview, AdminTenants, AdminTenantDetail, AdminBilling,
  AdminFeatureFlags, AdminAuditLog, AdminIntegrations,
  AdminSystemHealth, AdminModeration, AdminCompliance,
  AdminGdprRequests, AdminLeads,
} from "./pages/AppPages";
import AdminVideoProviders from "./pages/admin/AdminVideoProviders";
import KahReceptionist from "./pages/KahReceptionist";
import KahPricing from "./pages/KahPricing";
import KahAdmin from "./pages/KahAdmin";
import RoofingPortal from "./pages/RoofingPortal";
import CampaignForm from "./pages/CampaignForm";

const queryClient = new QueryClient();

const P = ({ children }: { children: React.ReactNode }) => (
  <ProtectedRoute>{children}</ProtectedRoute>
);

const A = ({ children }: { children: React.ReactNode }) => (
  <AdminRoute>{children}</AdminRoute>
);

const BrandingBootstrap = () => {
  useBrandingBootstrap();
  return null;
};

// Matango's own guide does not belong on a customer's sign-up form.
const KahGuide = () => useLocation().pathname.startsWith("/f/") ? null : <KahChatWidget />;

const IdleTimeoutWatcher = () => {
  const { user } = useAuth();
  const { showWarning, handleContinue, handleLogout } = useIdleTimeout(!!user);
  return <IdleWarningDialog open={showWarning} onContinue={handleContinue} onLogout={handleLogout} />;
};

const App = () => (
  <ErrorBoundary>
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <I18nProvider>
      <ThemeProvider>
      <AuthProvider>
        <BrandingBootstrap />
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            {/* Public */}
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/about" element={<About />} />
            <Route path="/pricing" element={<Pricing />} />
            <Route path="/meet-kah" element={<MeetKah />} />
            <Route path="/personas" element={<Personas />} />
            <Route path="/personas/:slug" element={<PersonaDetail />} />
            <Route path="/industries" element={<Industries />} />
            <Route path="/industries/:slug" element={<IndustryDetail />} />
            <Route path="/discover" element={<Discover />} />
            <Route path="/onboarding/profile" element={<P><OnboardingProfile /></P>} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<TermsOfService />} />
            <Route path="/support" element={<Support />} />
            <Route path="/investors" element={<Investors />} />
            <Route path="/contact" element={<Contact />} />

            {/* Customers' campaign sign-up forms */}
            <Route path="/f/:slug" element={<CampaignForm />} />

            {/* Protected — Dashboard */}
            <Route path="/dashboard" element={<P><Dashboard /></P>} />

            {/* Protected — Core */}
            <Route path="/brand-brain" element={<P><BrandBrain /></P>} />
            <Route path="/campaign-factory" element={<P><CampaignFactory /></P>} />

            {/* Protected — Create */}
            <Route path="/influencer-studio" element={<P><InfluencerStudio /></P>} />
            <Route path="/influencer/:id" element={<P><InfluencerDetail /></P>} />
            <Route path="/create-influencer" element={<P><CreateInfluencer /></P>} />
            <Route path="/create-influencer-pro" element={<P><CreateInfluencerPro /></P>} />
            <Route path="/generation-workspace" element={<P><GenerationWorkspace /></P>} />
            <Route path="/generation-workspace/:id" element={<P><GenerationWorkspace /></P>} />
            <Route path="/video-studio" element={<P><VideoStudio /></P>} />
            <Route path="/video-studio-pro" element={<P><VideoStudioPro /></P>} />
            <Route path="/video-scripts" element={<P><VideoScripts /></P>} />
            <Route path="/story-studio" element={<P><StoryStudio /></P>} />
            <Route path="/asset-library" element={<P><AssetLibrary /></P>} />
            <Route path="/templates" element={<P><Templates /></P>} />
            <Route path="/template-marketplace" element={<P><TemplateMarketplace /></P>} />
            <Route path="/bulk-create" element={<P><BulkCreate /></P>} />
            <Route path="/chat/:id" element={<P><Chat /></P>} />

            {/* Protected — Distribute */}
            <Route path="/campaigns" element={<P><Campaigns /></P>} />
            <Route path="/campaigns/:id" element={<P><CampaignDetail /></P>} />
            <Route path="/schedule" element={<P><Schedule /></P>} />
            <Route path="/social-connections" element={<P><SocialConnections /></P>} />
            <Route path="/social-callback" element={<P><SocialCallback /></P>} />
            <Route path="/scheduler" element={<Navigate to="/schedule" replace />} />

            {/* Roofing customers: shows its own sign-up when signed out */}
            <Route path="/portal/roofing" element={<RoofingPortal />} />
            <Route path="/portal" element={<Navigate to="/portal/roofing" replace />} />

            {/* Redirects */}
            <Route path="/studio" element={<Navigate to="/influencer-studio" replace />} />
            <Route path="/social" element={<Navigate to="/social-connections" replace />} />
            <Route path="/video" element={<Navigate to="/video-studio" replace />} />
            <Route path="/analytics" element={<Navigate to="/analytics-hub" replace />} />

            {/* Protected — Analyze */}
            <Route path="/analytics-hub" element={<P><AnalyticsHub /></P>} />
            <Route path="/ab-testing" element={<P><ABTesting /></P>} />
            <Route path="/leads" element={<P><Leads /></P>} />

            {/* Protected — Manage */}
            <Route path="/brands" element={<P><Brands /></P>} />
            <Route path="/brands/new" element={<P><Brands /></P>} />
            <Route path="/white-label" element={<P><WhiteLabel /></P>} />
            <Route path="/team" element={<P><Team /></P>} />
            <Route path="/notifications" element={<P><Notifications /></P>} />
            <Route path="/account-settings" element={<P><AccountSettings /></P>} />
            <Route path="/settings" element={<P><AccountSettings /></P>} />
            <Route path="/ai-providers" element={<P><AIProvidersPage /></P>} />
            <Route path="/usage-analytics" element={<P><UsageAnalyticsPage /></P>} />

            {/* Protected — AAO */}
            <Route path="/aao-studio" element={<P><AAOStudioPage /></P>} />
            <Route path="/aao-glossary" element={<P><AAOGlossary /></P>} />
            <Route path="/operators/kah/pricing" element={<KahPricing />} />
            <Route path="/operators/kah/admin" element={<AdminRoute><KahAdmin /></AdminRoute>} />
            <Route path="/operators/kah/:industry" element={<P><KahReceptionist /></P>} />
            <Route path="/operators/kah" element={<P><KahReceptionist /></P>} />

            {/* Protected — Admin */}
            <Route path="/admin" element={<A><AdminOverview /></A>} />
            <Route path="/admin/tenants" element={<A><AdminTenants /></A>} />
            <Route path="/admin/tenants/:id" element={<A><AdminTenantDetail /></A>} />
            <Route path="/admin/billing" element={<A><AdminBilling /></A>} />
            <Route path="/admin/feature-flags" element={<A><AdminFeatureFlags /></A>} />
            <Route path="/admin/audit-log" element={<A><AdminAuditLog /></A>} />
            <Route path="/admin/integrations" element={<A><AdminIntegrations /></A>} />
            <Route path="/admin/system-health" element={<A><AdminSystemHealth /></A>} />
            <Route path="/admin/moderation" element={<A><AdminModeration /></A>} />
            <Route path="/admin/compliance" element={<A><AdminCompliance /></A>} />
            <Route path="/admin/gdpr" element={<A><AdminGdprRequests /></A>} />
            <Route path="/admin/leads" element={<A><AdminLeads /></A>} />
            <Route path="/admin/video-providers" element={<A><AdminVideoProviders /></A>} />

            {/* Auth callback */}
            <Route path="/auth/callback" element={<Auth />} />

            {/* Catch-all */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          <KahGuide />
          <IdleTimeoutWatcher />
        </BrowserRouter>
      </AuthProvider>
      </ThemeProvider>
      </I18nProvider>
    </TooltipProvider>
  </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
