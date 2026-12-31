import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ROOFERS_PACK } from "@/lib/knowledgePacks/roofers";
import { KNOWLEDGE_CATEGORIES } from "@/lib/operatorToolRegistry";
import type { KnowledgeDoc } from "@/hooks/useRoofingPortal";

interface Props {
  docs: KnowledgeDoc[];
  confirmed: boolean;
  loadingPack: boolean;
  busy: boolean;
  onLoad: () => void;
  onSaveDoc: (doc: KnowledgeDoc, text: string) => Promise<unknown>;
  onRemoveDoc: (doc: KnowledgeDoc) => void;
  onConfirm: () => void;
  onNext: () => void;
}

export default function PackStep({ docs, confirmed, loadingPack, busy, onLoad, onSaveDoc, onRemoveDoc, onConfirm, onNext }: Props) {
  const [agreed, setAgreed] = useState(false);

  if (!docs.length) {
    return (
      <div className="rounded-lg border bg-card p-8">
        <h3 className="text-lg font-semibold">{ROOFERS_PACK.length} roofing answers, ready to load</h3>
        <p className="mt-2 max-w-prose text-muted-foreground">
          Services, price ranges, insurance claims, materials, warranties and the questions homeowners ask most. Your company details are filled in for you.
        </p>
        <Button size="lg" className="mt-6" disabled={loadingPack} onClick={onLoad}>
          {loadingPack && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Load the roofing pack
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <p className="max-w-prose text-muted-foreground">
        Ka'h repeats these to your customers. The prices, warranties, financing and certifications are common examples, so change or remove anything that isn't true for you.
      </p>
      <Accordion type="multiple" className="rounded-lg border bg-card px-5">
        {KNOWLEDGE_CATEGORIES.map((c) => {
          const items = docs.filter((d) => d.category === c.id);
          if (!items.length) return null;
          return (
            <AccordionItem key={c.id} value={c.id} className="last:border-b-0">
              <AccordionTrigger className="text-left">
                <span>{c.label} <span className="font-normal text-muted-foreground">({items.length})</span></span>
              </AccordionTrigger>
              <AccordionContent className="space-y-6 pb-6">
                {items.map((d) => <Answer key={d.id} doc={d} busy={busy} onSave={onSaveDoc} onRemove={onRemoveDoc} />)}
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-6">
        {confirmed ? (
          <>
            <p className="text-sm text-muted-foreground">You confirmed these answers.</p>
            <Button size="lg" onClick={onNext}>Continue to test calls</Button>
          </>
        ) : (
          <>
            <div className="flex items-start gap-3">
              <Checkbox id="pack-true" checked={agreed} onCheckedChange={(v) => setAgreed(v === true)} className="mt-0.5" />
              <Label htmlFor="pack-true" className="max-w-md font-normal leading-snug">I reviewed these answers and they are true for my business.</Label>
            </div>
            <Button size="lg" disabled={!agreed || busy} onClick={onConfirm}>Confirm answers</Button>
          </>
        )}
      </div>
    </div>
  );
}

function Answer({ doc, busy, onSave, onRemove }: { doc: KnowledgeDoc; busy: boolean; onSave: Props["onSaveDoc"]; onRemove: Props["onRemoveDoc"] }) {
  const saved = (doc.doc_type === "faq" ? doc.answer : doc.content) ?? "";
  const [text, setText] = useState(saved);
  const changed = text.trim() !== saved.trim();
  const id = `answer-${doc.id}`;
  return (
    <div>
      <Label htmlFor={id} className="font-medium">{doc.question ?? doc.title}</Label>
      <Textarea id={id} className="mt-2" rows={Math.min(10, Math.max(2, Math.ceil(text.length / 95) + text.split("\n").length - 1))} value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} />
      <div className="mt-2 flex gap-2">
        {changed && <Button size="sm" disabled={busy || !text.trim()} onClick={() => onSave(doc, text.trim())}>Save change</Button>}
        {changed && <Button size="sm" variant="ghost" onClick={() => setText(saved)}>Undo</Button>}
        {!changed && doc.doc_type === "faq" && <Button size="sm" variant="ghost" className="text-muted-foreground" disabled={busy} aria-label={`Remove: ${doc.question}`} onClick={() => onRemove(doc)}>Remove</Button>}
      </div>
    </div>
  );
}
