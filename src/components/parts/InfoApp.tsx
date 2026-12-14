import QRCode from "qrcode";
import { getLocale, getTranslations } from "next-intl/server";
import { Card, PageHead } from "@/components/ui/Card";
import { Markdown } from "@/components/ui/Markdown";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import type { InfoPage } from "@/lib/types";

export async function InfoApp({ embed = false }: { embed?: boolean }) {
  await requireActive();
  const t = await getTranslations("information");
  const locale = await getLocale();
  const supabase = await createClient();
  const { data } = await supabase.from("info_pages").select("*").eq("slug", "app-guide").maybeSingle();
  const guide = data as InfoPage | null;
  const url = env.appUrl();
  const svg = await QRCode.toString(url, { type: "svg", margin: 0, color: { dark: "#241B3A", light: "#00000000" } });
  return (
    <>
      {!embed && <PageHead title={t("appTitle")} sub={t("appSub")} />}
      {!embed && <SectionTabs />}
      <div className="grid2">
        <Card icon="qr" title={t("shareTitle")}>
          {/* The SVG is generated on the server by the qrcode library from our own URL. */}
          <div className="qr" role="img" aria-label={t("qrLabel", { url })} dangerouslySetInnerHTML={{ __html: svg }} />
          <div className="kbd">{url.replace(/^https?:\/\//, "")}</div>
          <p className="muted" style={{ margin: 0 }}>{t("shareBody")}</p>
        </Card>
        <Card icon="phone" title={t("installTitle")}>
          <b>iPhone</b>
          <ol className="muted" style={{ margin: 0, paddingLeft: 22, listStyle: "decimal" }}>
            <li>{t("ios1")}</li><li>{t("ios2")}</li><li>{t("ios3")}</li>
          </ol>
          <b>Android</b>
          <ol className="muted" style={{ margin: 0, paddingLeft: 22, listStyle: "decimal" }}>
            <li>{t("android1")}</li><li>{t("android2")}</li>
          </ol>
        </Card>
        {guide && (
          <Card icon="book" title={locale === "sv" ? guide.title_sv : guide.title_en} className="span-2">
            <Markdown text={locale === "sv" ? guide.body_sv : guide.body_en} />
          </Card>
        )}
      </div>
    </>
  );
}
