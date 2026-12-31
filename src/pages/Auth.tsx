import { useState, useEffect } from "react";
import { useSearchParams, Link, useNavigate } from "react-router-dom";
import { Mail, ArrowRight, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import matangoIcon from "@/assets/matango-icon.png";
import PasswordStrength from "@/components/PasswordStrength";
import { WELCOME_GREETINGS } from "@/lib/i18n/translations";
import { useI18n } from "@/lib/i18n/context";
import { useAuth } from "@/hooks/useAuth";

const NEXT_KEY = "auth_next";

/** Where to go after sign-in: only a page of this site, from the link or an earlier step of the same sign-in. */
function readNext(param: string | null): string {
  const next = param ?? sessionStorage.getItem(NEXT_KEY);
  return next && /^\/(?![/\\])/.test(next) ? next : "/dashboard";
}

const Auth = () => {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const [next] = useState(() => readNext(searchParams.get("next")));
  const hasNext = next !== "/dashboard";
  const navigate = useNavigate();
  const { t } = useI18n();
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [isSignup, setIsSignup] = useState(searchParams.get("mode") === "signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [greetingIdx, setGreetingIdx] = useState(0);

  // Signed in, now or already: continue to the page they came for
  useEffect(() => {
    if (!user) return;
    sessionStorage.removeItem(NEXT_KEY);
    navigate(next, { replace: true });
  }, [user, next, navigate]);

  useEffect(() => {
    const interval = setInterval(() => {
      setGreetingIdx((i) => (i + 1) % WELCOME_GREETINGS.length);
    }, 2400);
    return () => clearInterval(interval);
  }, []);

  const handleGoogleSignIn = async () => {
    if (hasNext) sessionStorage.setItem(NEXT_KEY, next);
    const { error } = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin + (hasNext ? "/auth/callback" : "/dashboard"),
    });
    if (error) {
      toast.error("Google sign-in failed. Please try again.");
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) { toast.error("Please fill in all fields."); return; }
    if (password.length < 6) { toast.error("Password must be at least 6 characters."); return; }
    setLoading(true);
    try {
      if (isSignup) {
        const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: hasNext ? `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` : window.location.origin } });
        if (error) throw error;
        toast.success("Check your email to confirm your account.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err: any) {
      toast.error(err.message || "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  const greeting = WELCOME_GREETINGS[greetingIdx];

  return (
    <div className="min-h-screen flex items-center justify-center bg-emerald-950 px-6">
      <div className="w-full max-w-sm">
        <Link to="/" className="flex flex-col items-center gap-2 mb-8">
          <img src={matangoIcon} alt="matango.ai" className="h-12 w-12 rounded-xl" />
          <span className="font-display text-xl font-bold text-cream-50">
            matango<span className="text-gold-400">.ai</span>
          </span>
        </Link>

        <div className="bg-emerald-900/60 border border-emerald-800/50 rounded-2xl p-8 shadow-luxury">
          {/* Rotating welcome */}
          <div className="h-10 mb-1 flex items-center justify-center overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.h2
                key={greeting.lang}
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -20, opacity: 0 }}
                transition={{ duration: 0.35 }}
                className="font-display text-2xl font-semibold text-cream-50 text-center"
              >
                {isSignup ? greeting.text : greeting.text}
              </motion.h2>
            </AnimatePresence>
          </div>
          <p className="text-sm text-cream-100/50 text-center mb-8">
            {isSignup ? t("signup_subtitle") : t("sign_in_subtitle")}
          </p>

          {/* OAuth */}
          <div className="space-y-3 mb-6">
            <button onClick={handleGoogleSignIn}
              className="w-full flex items-center justify-center gap-3 rounded-lg border border-emerald-700/50 bg-emerald-800/40 px-4 py-3 text-sm font-medium text-cream-50 hover:border-gold-400 transition-colors">
              <svg className="h-5 w-5" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              {t("continue_google")}
            </button>

            <button disabled className="w-full flex items-center justify-center gap-3 rounded-lg border border-emerald-800/30 bg-emerald-900/30 px-4 py-3 text-sm font-medium text-cream-100/30 cursor-not-allowed">
              <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
              LinkedIn <span className="text-[10px] uppercase tracking-wider bg-emerald-800/50 px-1.5 py-0.5 rounded ml-auto">Soon</span>
            </button>

            <button disabled className="w-full flex items-center justify-center gap-3 rounded-lg border border-emerald-800/30 bg-emerald-900/30 px-4 py-3 text-sm font-medium text-cream-100/30 cursor-not-allowed">
              <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z"/></svg>
              GitHub <span className="text-[10px] uppercase tracking-wider bg-emerald-800/50 px-1.5 py-0.5 rounded ml-auto">Soon</span>
            </button>
          </div>

          {/* Divider */}
          <div className="relative mb-6">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-emerald-800/50" /></div>
            <div className="relative flex justify-center">
              <span className="bg-emerald-900/60 px-3 text-xs uppercase tracking-wider text-cream-100/40">{t("or_continue_email")}</span>
            </div>
          </div>

          {/* Email */}
          {!showEmailForm ? (
            <button onClick={() => setShowEmailForm(true)}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground hover:border hover:border-gold-400 transition-all">
              <Mail className="h-4 w-4" /> {t("continue_email")} <ArrowRight className="h-4 w-4 ml-1" />
            </button>
          ) : (
            <form className="space-y-4" onSubmit={handleEmailAuth}>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-emerald-700/50 bg-emerald-800/30 px-4 py-2.5 text-sm text-cream-50 placeholder:text-cream-100/30 focus:outline-none focus:ring-2 focus:ring-gold-500/50"
                placeholder={t("email_placeholder")} required />
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-emerald-700/50 bg-emerald-800/30 px-4 py-2.5 text-sm text-cream-50 placeholder:text-cream-100/30 focus:outline-none focus:ring-2 focus:ring-gold-500/50"
                placeholder={t("password_placeholder")} minLength={6} required />
              {isSignup && <PasswordStrength password={password} />}
              <button type="submit" disabled={loading}
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground hover:border hover:border-gold-400 transition-all disabled:opacity-50">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Mail className="h-4 w-4" />{isSignup ? t("create_account") : t("sign_in")}<ArrowRight className="h-4 w-4 ml-1" /></>}
              </button>
            </form>
          )}

          {showEmailForm && !isSignup && (
            <button
              onClick={async () => {
                if (!email) { toast.error("Enter your email first"); return; }
                try {
                  const { error } = await supabase.auth.resetPasswordForEmail(email, {
                    redirectTo: `${window.location.origin}/auth?mode=reset`,
                  });
                  if (error) throw error;
                  toast.success("Password reset email sent! Check your inbox.");
                } catch (err: any) {
                  toast.error(err.message || "Failed to send reset email");
                }
              }}
              className="w-full text-center text-sm text-gold-400 hover:underline mt-3"
            >
              {t("forgot_password")}
            </button>
          )}

          <p className="mt-6 text-center text-sm text-cream-100/40">
            {isSignup ? t("have_account") : t("no_account")}{" "}
            <button onClick={() => setIsSignup(!isSignup)} className="text-gold-400 hover:underline font-medium">
              {isSignup ? t("sign_in") : t("sign_up")}
            </button>
          </p>

          <p className="mt-4 text-center text-[11px] text-cream-100/30 leading-relaxed">
            {t("terms_agree")}{" "}
            <a href="/terms" className="text-gold-400/70 hover:underline">{t("terms")}</a> and{" "}
            <a href="/privacy" className="text-gold-400/70 hover:underline">{t("privacy")}</a>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Auth;
