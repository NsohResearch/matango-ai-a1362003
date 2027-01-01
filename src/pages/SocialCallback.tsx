import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { callEdgeFunction } from "@/lib/edge-functions";
import { channelName } from "@/lib/publishing";

/** Where Meta sends people back after they choose the accounts to share. */
const SocialCallback = () => {
  const [params] = useSearchParams();
  const qc = useQueryClient();
  const started = useRef(false);
  const [result, setResult] = useState<{ channels?: { platform: string; name: string }[]; error?: string } | null>(null);

  useEffect(() => {
    // The code works once, so it is never sent twice.
    if (started.current) return;
    started.current = true;
    const code = params.get("code");
    const state = params.get("state");
    if (!code || !state) return setResult({ error: "The sign-in was cancelled. No channel was connected." });
    callEdgeFunction("social-connect", { action: "finish", code, state })
      .then((r) => { void qc.invalidateQueries({ queryKey: ["social-connections"] }); setResult(r); })
      .catch((e: Error) => setResult({ error: e.message }));
  }, [params, qc]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="max-w-md space-y-4 text-center">
        {!result ? <><Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" /><h1 className="font-display text-2xl">Connecting your channels</h1></>
          : result.error ? <><h1 className="font-display text-2xl">Not connected</h1><p className="text-muted-foreground">{result.error}</p></>
          : <><CheckCircle2 className="mx-auto h-10 w-10 text-primary" /><h1 className="font-display text-2xl">Channels connected</h1><ul className="text-muted-foreground">{result.channels?.map((c) => <li key={c.platform + c.name}>{channelName(c.platform)}: {c.name}</li>)}</ul></>}
        {result && (window.opener ? <Button onClick={() => window.close()}>Close this window</Button> : <Button asChild><Link to="/social-connections">Go to Channels</Link></Button>)}
      </div>
    </main>
  );
};

export default SocialCallback;
