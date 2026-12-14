"use client";

import { useActionState } from "react";
import { Button, Field, inputClass } from "@/components/ui";
import { signup, type FormState } from "../login/actions";
import { FormError, TermsCheckbox } from "../login/_components/auth-shell";

// Registration, in the order of Jens's "Client Portal registration & Landing Page flow (version 6)":
// the brand's marketing contact, the market, the company and its address, then the login.
export function SignupForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(signup, {});
  const v = state.values ?? {};
  return (
    <form action={action} className="space-y-6">
      <FormError message={state.error} />

      <fieldset className="space-y-4">
        <legend className="text-xs font-semibold tracking-[0.12em] text-muted uppercase">You</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name">
            <input name="firstName" autoComplete="given-name" required defaultValue={v.firstName} className={inputClass} />
          </Field>
          <Field label="Last name">
            <input name="lastName" autoComplete="family-name" required defaultValue={v.lastName} className={inputClass} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Your title">
            <input name="title" autoComplete="organization-title" required placeholder="e.g. Marketing Director" defaultValue={v.title} className={inputClass} />
          </Field>
          <Field label="Phone">
            <input name="phone" type="tel" autoComplete="tel" required defaultValue={v.phone} className={inputClass} />
          </Field>
        </div>
        <Field label="Work email" hint="You'll log in with this. Use your company email address if you can.">
          <input name="email" type="email" autoComplete="email" required defaultValue={v.email} className={inputClass} />
        </Field>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-xs font-semibold tracking-[0.12em] text-muted uppercase">Your company</legend>
        <Field label="What do you make?" hint="We use the page design for your market.">
          <select name="vertical" required defaultValue={v.vertical ?? "wine_spirits"} className={inputClass}>
            <option value="wine_spirits">Wine &amp; Spirits</option>
            <option value="retail">Retail clothing</option>
            <option value="cosmetics">Cosmetics</option>
            <option value="electronics">Consumer electronics</option>
          </select>
        </Field>
        <Field label="Company name">
          <input name="companyName" autoComplete="organization" required placeholder="e.g. Ridgeline Cellars" defaultValue={v.companyName} className={inputClass} />
        </Field>
        <Field label="Company website" hint="We build your pages from it, and it helps us confirm the account is yours.">
          <input name="website" inputMode="url" required placeholder="yourwinery.com" defaultValue={v.website} className={inputClass} />
        </Field>
        <Field label="Address (for billing)">
          <input name="address" autoComplete="street-address" required defaultValue={v.address} className={inputClass} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
          <Field label="City">
            <input name="city" autoComplete="address-level2" required defaultValue={v.city} className={inputClass} />
          </Field>
          <Field label="State">
            <input name="state" autoComplete="address-level1" required maxLength={40} defaultValue={v.state} className={inputClass} />
          </Field>
          <Field label="ZIP">
            <input name="zip" autoComplete="postal-code" required maxLength={12} defaultValue={v.zip} className={inputClass} />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-xs font-semibold tracking-[0.12em] text-muted uppercase">Your login</legend>
        <Field label="Password" hint="At least 8 characters.">
          <input name="password" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
        </Field>
        <p className="text-xs text-muted">No card needed now. You can pay page fees and tag orders by card in your portal later, or ask for an invoice.</p>
      </fieldset>

      <TermsCheckbox />
      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? "Registering…" : "Register"}
      </Button>
    </form>
  );
}
