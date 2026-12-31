import { Link } from "react-router-dom";
import { CheckCircle2, Circle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PortalStatus } from "@/hooks/useRoofingPortal";

interface Props { status: PortalStatus; busy: boolean; onSetLive: (live: boolean) => void }

export default function LaunchStep({ status, busy, onSetLive }: Props) {
  const live = status.status === "live";
  const groups = [
    { title: "Your part", items: status.items.filter((i) => i.owner === "business") },
    { title: "Matango's part", items: status.items.filter((i) => i.owner === "matango") },
  ];
  return (
    <div className="space-y-8">
      <div className="grid gap-6 md:grid-cols-2">
        {groups.map((g) => (
          <section key={g.title} className="rounded-lg border bg-card p-6">
            <h3 className="font-semibold">{g.title}</h3>
            <ul className="mt-4 space-y-4">
              {g.items.map((i) => (
                <li key={i.id} className="flex gap-3">
                  {i.ok ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-label="Done" />
                    : <Circle className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-label="Not done" />}
                  <div>
                    <p className="text-sm font-medium">{i.label}</p>
                    <p className="text-xs text-muted-foreground">{i.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-6">
        <p className="max-w-prose text-sm text-muted-foreground">
          {live ? "Ka'h is answering your calls." : status.ready ? "Everything is ready. Ka'h starts answering as soon as you go live." : "Ka'h can go live once every item above is done."}
        </p>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="lg"><Link to="/operators/kah/roofers">Open Ka'h's workspace</Link></Button>
          <Button size="lg" variant={live ? "outline" : "default"} disabled={busy || (!live && !status.ready)} onClick={() => onSetLive(!live)}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{live ? "Pause Ka'h" : "Go live"}
          </Button>
        </div>
      </div>
    </div>
  );
}
