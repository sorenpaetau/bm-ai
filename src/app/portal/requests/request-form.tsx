"use client";

import { useActionState } from "react";
import { Button, inputClass } from "@/components/ui";
import type { RequestState } from "./actions";

/** "Ask B&M to change something" (one page) or "Ask for more pages" (the Products list). */
export function RequestForm({
  action,
  label,
  placeholder,
  button,
}: {
  action: (prev: RequestState, form: FormData) => Promise<RequestState>;
  label: string;
  placeholder: string;
  button: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  if (state.ok) {
    return <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200 ring-inset">{state.ok}</p>;
  }
  return (
    <form action={formAction} className="space-y-2">
      <label className="block space-y-1">
        <span className="text-sm font-medium">{label}</span>
        <textarea name="message" rows={3} required maxLength={4000} placeholder={placeholder} className={inputClass} />
      </label>
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? "Sending…" : button}
      </Button>
    </form>
  );
}
