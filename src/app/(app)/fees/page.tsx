import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Card, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDay } from "@/lib/time";
import type { MyFee } from "@/lib/types";

export const metadata = { title: "Monthly fee" };


export default async function FeePage() {
  await requireActive();
  const t = await getTranslations("fees");
  const locale = await getLocale();
  const nf = new Intl.NumberFormat(locale === "sv" ? "sv-SE" : "en-GB", { maximumFractionDigits: 2 });
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_fee");
  const fee = (data?.[0] ?? null) as MyFee | null;
  return (
    <>
      <PageHead title={t("title")} sub={t("sub")} />
      <SectionTabs />
      <div className="grid2">
        <Card icon="fees" title={t("yourFee")}>
          {fee ? (
            <>
              <div className="stat">{t("sek", { amount: nf.format(fee.monthly_sek) })}</div>
              <div className="muted">{t("perMonth")}</div>
              <table className="tb mt">
                <tbody>
                  <tr><th scope="row">{t("flatLabel")}</th><td>{fee.flat_id}</td></tr>
                  <tr><th scope="row">{t("area")}</th><td>{t("sqm", { n: nf.format(fee.area_sqm) })}</td></tr>
                  <tr><th scope="row">{t("rate")}</th><td>{t("ratePerSqm", { rate: nf.format(fee.sek_per_sqm) })}</td></tr>
                  <tr><th scope="row">{t("validFrom")}</th><td>{formatDay(fee.valid_from, locale, { day: "numeric", month: "long", year: "numeric" })}</td></tr>
                </tbody>
              </table>
            </>
          ) : (
            <div className="muted">{t("noFee")}</div>
          )}
        </Card>
        <Card icon="information" title={t("howCalculated")}>
          <p className="muted" style={{ margin: 0 }}>{t("calcBody")}</p>
          <Link className="link mt" href="/fees/payment">{t("howToPay")} →</Link>
          <Link className="link" href="/fees/history">{t("seeHistory")} →</Link>
        </Card>
      </div>
      <div className="card note">
        <div className="ch"><span className="ic"><span aria-hidden>🔒</span></span><h2 style={{ fontSize: 14.5 }}>{t("privacyTitle")}</h2></div>
        <p className="muted" style={{ margin: 0 }}>{t("privacyBody")}</p>
      </div>
    </>
  );
}
