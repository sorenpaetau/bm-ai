"use client";

import { useActionState } from "react";
import { submitStarterKit } from "@/app/(marketing)/starter-kit/actions";
import { FormMessage, Honeypot, SubmitButton, SuccessPanel, TextArea, TextField } from "./form-fields";
import { initialFormState } from "./forms";

export function StarterKitForm() {
  const [state, action] = useActionState(submitStarterKit, initialFormState);

  if (state.status === "success") {
    return (
      <SuccessPanel title="Request received!">
        <p>
          Thanks{state.values?.contactName ? `, ${state.values.contactName.split(" ")[0]}` : ""}. We&apos;ll build your page from
          your website and email {state.values?.email ?? "you"} when it&apos;s ready to check, then send your stickers.
        </p>
      </SuccessPanel>
    );
  }

  return (
    <form action={action} className="relative space-y-5" noValidate>
      <Honeypot />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField name="companyName" label="Company name" state={state} required autoComplete="organization" />
        <TextField name="contactName" label="Your name" state={state} required autoComplete="name" />
        <TextField name="email" label="Email" type="email" state={state} required autoComplete="email" />
        <TextField name="phone" label="Phone" type="tel" state={state} autoComplete="tel" />
      </div>
      <TextField
        name="website"
        label="Your winery's website"
        state={state}
        required
        inputMode="url"
        placeholder="yourwinery.com"
        hint="We build your page from it: your wine, your story and your pictures."
      />
      <TextArea
        name="productDescription"
        label="Which wine would you like to try it on?"
        state={state}
        required
        rows={3}
        placeholder="For example: Ridgeline Cellars Cabernet Sauvignon 2023, Napa Valley"
        hint="Just the name is plenty."
      />
      <TextArea
        name="shippingAddress"
        label="Shipping address"
        state={state}
        required
        rows={3}
        placeholder={"Street\nCity, State ZIP"}
        hint="Where we send your stickers. US, Canada and Mexico for now."
      />
      <FormMessage state={state} />
      <p className="text-xs text-muted">
        By sending this you agree to our{" "}
        <a href="/terms" className="underline">
          Terms of use
        </a>{" "}
        and{" "}
        <a href="/privacy" className="underline">
          Privacy policy
        </a>
        .
      </p>
      <SubmitButton>Request my free kit</SubmitButton>
    </form>
  );
}
