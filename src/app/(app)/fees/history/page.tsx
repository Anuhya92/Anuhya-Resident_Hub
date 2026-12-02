import { getLocale, getTranslations } from "next-intl/server";
import { Card, Empty, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDay } from "@/lib/time";
import type { MyFee } from "@/lib/types";

export const metadata = { title: "Fee changes" };

export default async function FeeHistoryPage() {
  await requireActive();
  const t = await getTranslations("fees");
  const locale = await getLocale();
  const nf = new Intl.NumberFormat(locale === "sv" ? "sv-SE" : "en-GB", { maximumFractionDigits: 2 });
  const supabase = await createClient();
  const [{ data: rates }, { data: mine }] = await Promise.all([
    supabase.from("fee_rates").select("*").order("valid_from", { ascending: false }),
    supabase.rpc("my_fee"),
  ]);
  const fee = (mine?.[0] ?? null) as MyFee | null;
  const rows = (rates ?? []) as { id: string; valid_from: string; sek_per_sqm: number; change_pct: number | null; note: string }[];
  return (
    <>
      <PageHead title={t("historyTitle")} sub={t("historySub")} />
      <SectionTabs />
      <Card icon="log" title={t("rates")}>
        {rows.length === 0 ? <Empty>{t("noRates")}</Empty> : (
          <div className="scroll">
            <table className="tb">
              <thead>
                <tr><th>{t("validFrom")}</th><th>{t("rate")}</th><th>{t("change")}</th>{fee && <th>{t("forYourFlat")}</th>}<th>{t("reason")}</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{formatDay(r.valid_from, locale, { day: "numeric", month: "short", year: "numeric" })}</td>
                    <td>{t("ratePerSqm", { rate: nf.format(r.sek_per_sqm) })}</td>
                    <td>{r.change_pct != null ? `${r.change_pct > 0 ? "+" : ""}${nf.format(r.change_pct)} %` : "–"}</td>
                    {fee && <td>{t("sek", { amount: nf.format(Math.round(fee.area_sqm * r.sek_per_sqm)) })}</td>}
                    <td className="muted">{r.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
