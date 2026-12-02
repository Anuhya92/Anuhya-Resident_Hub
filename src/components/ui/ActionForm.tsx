"use client";
import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import { useTranslations } from "next-intl";

export type ActionState = { ok: boolean; error?: string; message?: string; at?: number } | null;
export type FormAction = (prev: ActionState, formData: FormData) => Promise<ActionState>;

/** A form bound to a server action. Shows the translated error or success message below the fields. */
export function ActionForm({
  action, children, className = "form", resetOnSuccess = false, id,
}: { action: FormAction; children: React.ReactNode; className?: string; resetOnSuccess?: boolean; id?: string }) {
  const [state, formAction] = useActionState(action, null);
  const t = useTranslations("errors");
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form ref={ref} action={formAction} className={className} id={id}>
      {children}
      <div aria-live="polite">
        {state?.error && <div className="msg-err" role="alert">{t.has(state.error) ? t(state.error) : state.error}</div>}
        {state?.ok && state.message && <div className="msg-ok">{state.message}</div>}
      </div>
    </form>
  );
}

export function SubmitButton({ children, className = "btn", pendingText }: { children: React.ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending}>
      {pending && pendingText ? pendingText : children}
    </button>
  );
}
