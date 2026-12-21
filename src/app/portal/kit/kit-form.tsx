"use client";

import { useActionState } from "react";
import { Button, Field, inputClass } from "@/components/ui";
import { requestFreeKit, type KitState } from "./actions";

/** The one-step free kit request inside the portal: which wine, and where to send the tags. */
export function KitForm({ defaultShipTo, tags }: { defaultShipTo: string; tags: string }) {
  const [state, action, pending] = useActionState<KitState, FormData>(requestFreeKit, {});
  if (state.ok) {
    return (
      <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 ring-1 ring-emerald-200 ring-inset">
        Thank you! We&apos;re on it. We&apos;ll build the page and email you when it&apos;s ready to check, then send your {tags}.
      </p>
    );
  }
  return (
    <form action={action} className="space-y-4">
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Which wine should we start with?">
          <input name="wine" required placeholder="e.g. our 2023 Cabernet Sauvignon" className={inputClass} />
        </Field>
        <Field label="Where should we send the tags?">
          <input name="shipTo" required defaultValue={defaultShipTo} autoComplete="street-address" className={inputClass} />
        </Field>
      </div>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Sending…" : "Send me the free kit"}
      </Button>
    </form>
  );
}
