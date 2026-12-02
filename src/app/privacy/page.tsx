import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Markdown } from "@/components/ui/Markdown";
import { createAdminClient } from "@/lib/supabase/admin";
import type { InfoPage } from "@/lib/types";

export const metadata = { title: "Privacy policy" };

/** Public page (needed before sign-up). Reads only the privacy policy row. */
export default async function PrivacyPage() {
  const t = await getTranslations("auth");
  const locale = await getLocale();
  let page: InfoPage | null = null;
  try {
    const { data } = await createAdminClient().from("info_pages").select("*").eq("slug", "privacy").maybeSingle();
    page = data as InfoPage | null;
  } catch {
    page = null;
  }
  return (
    <main className="auth-wrap">
      <div className="auth-card" style={{ maxWidth: 640 }}>
        <h1 style={{ fontSize: 24 }}>{page ? (locale === "sv" ? page.title_sv : page.title_en) : t("privacy")}</h1>
        {page && <Markdown text={locale === "sv" ? page.body_sv : page.body_en} />}
        <Link href="/login" className="link">← {t("login")}</Link>
      </div>
    </main>
  );
}
