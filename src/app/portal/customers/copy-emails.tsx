"use client";

import { useState } from "react";
import { Button } from "@/components/ui";

/** Copies every email address, comma-separated, to paste into an email program's Bcc line or mailing tool. */
export function CopyEmails({ emails }: { emails: string[] }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="ghost"
      onClick={async () => {
        await navigator.clipboard.writeText(emails.join(", "));
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }}
    >
      {copied ? `Copied ${emails.length} email${emails.length === 1 ? "" : "s"}` : "Copy all email addresses"}
    </Button>
  );
}

/** Copies a piece of text, such as suggested sign-up wording. */
export function CopyText({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="ghost"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }}
    >
      {copied ? "Copied" : label}
    </Button>
  );
}
