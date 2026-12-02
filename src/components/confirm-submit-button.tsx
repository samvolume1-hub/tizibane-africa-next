"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

export function ConfirmSubmitButton({
  className,
  label,
  pendingLabel,
  confirmMessage,
  children,
}: {
  className: string;
  label: string;
  pendingLabel: string;
  confirmMessage: string;
  children: ReactNode;
}) {
  const { pending } = useFormStatus();
  return <button
    type="submit"
    className={className}
    aria-label={label}
    aria-busy={pending}
    disabled={pending}
    onClick={event => {
      if (!window.confirm(confirmMessage)) event.preventDefault();
    }}
  >
    {pending ? pendingLabel : children}
  </button>;
}
