import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { KahTier } from "@/config/kahTiers";
import type { PortalStatus } from "@/hooks/useRoofingPortal";
import { openKahCheckout } from "@/lib/kahCheckout";

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

interface Props { tier: KahTier; deploymentId: string; status: PortalStatus; onNext: () => void; onRefresh: () => void }

export default function PayStep({ tier, deploymentId, status, onNext, onRefresh }: Props) {
  const [opening, setOpening] = useState(false);
  const paid = status.items.find((i) => i.id === "payment")?.ok;
  const setup = status.subscription?.setup_fee_paid_at ? 0 : tier.setupFee ?? 0;

  if (paid) {
    return (
      <div className="rounded-lg border bg-card p-8">
        <h3 className="text-lg font-semibold">Your plan is paid</h3>
        <p className="mt-2 text-muted-foreground">You can change your card or cancel from Billing in Ka'h's workspace.</p>
        <Button size="lg" className="mt-6" onClick={onNext}>See what's left before go-live</Button>
      </div>
    );
  }

  const pay = async () => {
    setOpening(true);
    try {
      await openKahCheckout(deploymentId, tier.id);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setOpening(false);
    }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <div>
        <h3 className="text-lg font-semibold">{tier.name} plan</h3>
        <ul className="mt-4 space-y-2 text-sm">
          <li>{tier.calls}</li>
          <li>{tier.numbers}</li>
          {tier.features.map((f) => <li key={f}>{f}</li>)}
        </ul>
        <p className="mt-6 max-w-prose rounded-md border-l-4 border-accent bg-accent/10 p-4 text-sm">
          {status.canPay
            ? "Ka'h is ready for your calls. Your monthly plan starts when you pay, and you can go live right after."
            : "You pay last. Payment opens once your setup is finished and Matango has connected your phone line, calendar and texting."}
        </p>
      </div>

      <div className="h-fit rounded-lg border bg-card p-6">
        <dl className="space-y-3 text-sm">
          <div className="flex justify-between"><dt>{tier.name}, first month</dt><dd>{usd(tier.price)}</dd></div>
          {setup > 0 && <div className="flex justify-between"><dt>One-time setup</dt><dd>{usd(setup)}</dd></div>}
          <div className="flex justify-between border-t pt-3 text-base font-semibold"><dt>Due when you pay</dt><dd>{usd(tier.price + setup)}</dd></div>
        </dl>
        <p className="mt-2 text-xs text-muted-foreground">Then {usd(tier.price)} a month until you cancel.</p>
        <Button size="lg" className="mt-6 w-full" disabled={opening || !status.canPay} onClick={pay}>
          {opening && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Pay {usd(tier.price + setup)}
        </Button>
        {!status.canPay && <Button variant="outline" className="mt-3 w-full" onClick={onNext}>See what's left</Button>}
        <Button variant="link" className="mt-2 h-auto w-full p-0 text-xs" onClick={onRefresh}>I already paid, check again</Button>
      </div>
    </div>
  );
}
