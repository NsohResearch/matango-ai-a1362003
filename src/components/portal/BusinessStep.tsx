import { useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { roofingBusinessSchema, type RoofingBusiness, type RoofingBusinessForm } from "@/lib/knowledgePacks/roofingBusiness";

const TIMEZONES = [
  ["America/New_York", "Eastern"], ["America/Chicago", "Central"], ["America/Denver", "Mountain"],
  ["America/Phoenix", "Arizona"], ["America/Los_Angeles", "Pacific"], ["America/Anchorage", "Alaska"], ["Pacific/Honolulu", "Hawaii"],
];

interface Props { initial: RoofingBusiness | null; email: string; saving: boolean; onSave: (b: RoofingBusiness) => void }

export default function BusinessStep({ initial, email, saving, onSave }: Props) {
  const form = useForm<RoofingBusinessForm>({
    resolver: zodResolver(roofingBusinessSchema, undefined, { raw: true }),
    defaultValues: initial ? { ...initial, zips: initial.zips.join(", ") } : {
      companyName: "", ownerName: "", email, phone: "", address: "", license: "", emergencyPhone: "", zips: "",
      timezone: "America/Chicago", weekdayStart: "07:00", weekdayEnd: "19:00", saturday: false,
    },
  });

  const text = (name: FieldPath<RoofingBusinessForm>, label: string, props: React.ComponentProps<typeof Input> = {}, help?: string) => (
    <FormField control={form.control} name={name} render={({ field }) => (
      <FormItem>
        <FormLabel>{label}</FormLabel>
        <FormControl><Input {...props} {...field} value={String(field.value ?? "")} /></FormControl>
        {help && <FormDescription>{help}</FormDescription>}
        <FormMessage />
      </FormItem>
    )} />
  );

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit((values) => onSave(roofingBusinessSchema.parse(values)))} className="space-y-8" noValidate>
        <div className="grid gap-5 sm:grid-cols-2">
          {text("companyName", "Company name", { autoComplete: "organization" }, "Ka'h says this when answering.")}
          {text("ownerName", "Owner or manager", { autoComplete: "name" })}
          {text("phone", "Office phone", { type: "tel", autoComplete: "tel" })}
          {text("email", "Office email", { type: "email", autoComplete: "email" })}
          <div className="sm:col-span-2">{text("address", "Office address", { autoComplete: "street-address" })}</div>
          {text("license", "License number (optional)", {}, "Ka'h only quotes it if you add it.")}
          {text("emergencyPhone", "On-call number for active leaks", { type: "tel" }, "Emergencies are transferred here.")}
          <div className="sm:col-span-2">{text("zips", "ZIP codes you cover", { placeholder: "75201, 75202, 75204" }, "Separate them with commas. Ka'h declines jobs anywhere else.")}</div>
        </div>

        <fieldset className="space-y-4">
          <legend className="text-sm font-semibold">Office hours</legend>
          <div className="grid gap-5 sm:grid-cols-3">
            <FormField control={form.control} name="timezone" render={({ field }) => (
              <FormItem>
                <FormLabel>Time zone</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                  <SelectContent>{TIMEZONES.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )} />
            {text("weekdayStart", "Weekdays open", { type: "time" })}
            {text("weekdayEnd", "Weekdays close", { type: "time" })}
          </div>
          <FormField control={form.control} name="saturday" render={({ field }) => (
            <FormItem className="flex items-center gap-3 space-y-0">
              <FormControl><Checkbox checked={field.value} onCheckedChange={(v) => field.onChange(v === true)} /></FormControl>
              <FormLabel className="font-normal">Open Saturdays, 8 AM to 4 PM</FormLabel>
            </FormItem>
          )} />
        </fieldset>

        <div className="flex justify-end border-t pt-6">
          <Button type="submit" size="lg" disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save and continue
          </Button>
        </div>
      </form>
    </Form>
  );
}
