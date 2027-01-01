import { useState } from "react";
import { AlertTriangle, CheckCircle2, Facebook, Globe, Instagram, Loader2 } from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/DashboardLayout";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useSocialConnections } from "@/hooks/useData";
import { useCanPublish, useDisconnectChannel, useChannelSignIns } from "@/hooks/usePublishing";
import { callEdgeFunction } from "@/lib/edge-functions";
import { channelName, LATER_CHANNELS } from "@/lib/publishing";

const SIGN_INS = [
  { platform: "instagram", icon: Instagram, text: "Business and Creator accounts. Log in with Instagram or Facebook; you don’t need a Facebook Page." },
  { platform: "facebook", icon: Facebook, text: "Pages you manage. Log in with Facebook." },
] as const;
type Platform = (typeof SIGN_INS)[number]["platform"];

const SocialConnectionsPage = () => {
  // Returning from the sign-in window refreshes the list.
  const { data: channels, isLoading, refetch } = useSocialConnections();
  const { data: ready, isLoading: checking, isError: checkFailed } = useChannelSignIns();
  const canPublish = useCanPublish();
  const disconnect = useDisconnectChannel();
  const [leaving, setLeaving] = useState<{ id: string; name: string } | null>(null);
  const [opening, setOpening] = useState<Platform | null>(null);

  const connect = async (platform: Platform) => {
    // Opened inside the click so the browser does not block it.
    const popup = window.open("", "matango-channel", "width=680,height=760");
    if (!popup) return void toast.error("Your browser blocked the sign-in window. Allow pop-ups for Matango and try again.");
    setOpening(platform);
    try {
      const { url } = await callEdgeFunction("social-connect", { action: "start", platform, origin: window.location.origin });
      popup.location.href = url;
      const check = window.setInterval(() => { if (popup.closed) { window.clearInterval(check); void refetch(); } }, 1000);
    } catch (e) {
      popup.close();
      toast.error(e instanceof Error ? e.message : `${channelName(platform)} could not be opened.`);
    } finally {
      setOpening(null);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-4xl space-y-8 p-4 sm:p-6 lg:p-8">
        <header>
          <h1 className="flex items-center gap-2 font-display text-3xl font-bold"><Globe className="h-8 w-8 text-primary" /> Channels</h1>
          <p className="mt-1 text-muted-foreground">Connect the accounts Scheduler publishes to.</p>
        </header>

        <section className="glass-card divide-y divide-border rounded-xl px-6">
          {SIGN_INS.map(({ platform, icon: Icon, text }) => {
            const connected = channels?.some((c) => c.platform === platform);
            return (
              <div key={platform} className="py-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex min-w-0 flex-1 basis-64 items-center gap-4">
                    <Icon className="h-7 w-7 shrink-0 text-primary" aria-hidden />
                    <div>
                      <h2 className="font-medium">{channelName(platform)}</h2>
                      <p className="text-sm text-muted-foreground">{text}</p>
                    </div>
                  </div>
                  {canPublish && <Button onClick={() => void connect(platform)} disabled={!ready?.[platform] || !!opening}>{(opening === platform || checking) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{connected ? "Add or reconnect" : "Connect"} {channelName(platform)}</Button>}
                </div>
                {ready && !ready[platform] && <p className="mt-4 rounded-lg bg-accent/10 p-3 text-sm">Matango’s own {channelName(platform)} sign-in still has to be set up with Meta. Nothing can be published here until then.</p>}
              </div>
            );
          })}
          {checkFailed && <p className="py-4 text-sm text-destructive">We could not check these connections. Refresh the page to try again.</p>}
        </section>

        <section>
          <h2 className="mb-3 font-display text-xl">Connected</h2>
          {isLoading ? <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Loading channels" /> : channels?.length ? (
            <ul className="divide-y divide-border rounded-xl border border-border bg-card">
              {channels.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-4 p-4">
                  {c.platform === "instagram" ? <Instagram className="h-5 w-5" aria-hidden /> : <Facebook className="h-5 w-5" aria-hidden />}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{c.platform_username}</p>
                    <p className={`flex items-center gap-1.5 text-sm ${c.is_valid ? "text-muted-foreground" : "text-destructive"}`}>
                      {c.is_valid ? <><CheckCircle2 className="h-4 w-4 text-primary" aria-hidden /> {channelName(c.platform)}, ready to publish</> : <><AlertTriangle className="h-4 w-4" aria-hidden /> {channelName(c.platform)} needs to be reconnected</>}
                    </p>
                  </div>
                  {canPublish && <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setLeaving({ id: c.id, name: `${channelName(c.platform)} ${c.platform_username}` })}>Disconnect</Button>}
                </li>
              ))}
            </ul>
          ) : <p className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">No channels connected yet.</p>}
        </section>

        <p className="text-sm text-muted-foreground">Not available yet: {LATER_CHANNELS.join(", ")}.</p>
      </div>

      <AlertDialog open={!!leaving} onOpenChange={(open) => !open && setLeaving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Disconnect {leaving?.name}?</AlertDialogTitle><AlertDialogDescription>Posts waiting for this channel will be cancelled. Posts already published stay online.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Keep it</AlertDialogCancel><AlertDialogAction onClick={() => leaving && disconnect.mutate(leaving.id)}>Disconnect</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
};

export default SocialConnectionsPage;
