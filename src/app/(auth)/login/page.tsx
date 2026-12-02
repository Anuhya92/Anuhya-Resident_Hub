import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { resetPassword, signIn } from "../actions";
import { env } from "@/lib/env";
import { SetupNotice } from "@/components/SetupNotice";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (!env.isConfigured()) return <SetupNotice />;
  const { next } = await searchParams;
  const t = await getTranslations("auth");
  return (
    <>
      <div>
        <h1 style={{ fontSize: 24 }}>{t("loginTitle")}</h1>
        <p className="sub-h">{t("loginSub")}</p>
      </div>
      <ActionForm action={signIn}>
        <input type="hidden" name="next" value={next ?? "/"} />
        <label className="f">
          {t("email")}
          <input className="t" type="email" name="email" autoComplete="email" required />
        </label>
        <label className="f">
          {t("password")}
          <input className="t" type="password" name="password" autoComplete="current-password" required />
        </label>
        <SubmitButton className="btn full">{t("login")}</SubmitButton>
      </ActionForm>
      <details>
        <summary className="link">{t("forgot")}</summary>
        <ActionForm action={resetPassword} className="form" >
          <label className="f" style={{ marginTop: 10 }}>
            {t("email")}
            <input className="t" type="email" name="email" autoComplete="email" required />
          </label>
          <SubmitButton className="btn s">{t("sendReset")}</SubmitButton>
        </ActionForm>
      </details>
      <p className="muted">
        {t("noAccount")} <Link href="/signup" className="link">{t("createAccount")}</Link>
      </p>
      <p className="muted"><Link href="/privacy" className="link">{t("privacy")}</Link></p>
    </>
  );
}
