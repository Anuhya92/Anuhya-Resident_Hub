import { getLocale, getTranslations } from "next-intl/server";
import { Card, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getSetting, type FeeSettings } from "@/lib/data";
import type { MyFee } from "@/lib/types";

export const metadata = { title: "Payment instructions" };

export default async function PaymentPage() {
  await requireActive();
  const t = await getTranslations("fees");
  const locale = await getLocale();
  const nf = new Intl.NumberFormat(locale === "sv" ? "sv-SE" : "en-GB", { maximumFractionDigits: 2 });
  const supabase = await createClient();
  const [{ data }, settings] = await Promise.all([supabase.rpc("my_fee"), getSetting<FeeSettings>("fees")]);
  const fee = (data?.[0] ?? null) as MyFee | null;
  return (
    <>
      <PageHead title={t("paymentTitle")} sub={t("paymentSub")} />
      <SectionTabs />
      <div className="grid2">
        <Card icon="fees" title={t("payDetails")}>
          <table className="tb">
            <tbody>
              <tr><th scope="row">{t("recipient")}</th><td>{settings?.recipient ?? "–"}</td></tr>
              <tr><th scope="row">{t("bankgiro")}</th><td><span className="kbd">{settings?.bankgiro ?? "–"}</span></td></tr>
              <tr><th scope="row">{t("reference")}</th><td><span className="kbd">{fee?.payment_ref ?? "–"}</span></td></tr>
              <tr><th scope="row">{t("amount")}</th><td>{fee ? t("sek", { amount: nf.format(fee.monthly_sek) }) : "–"}</td></tr>
              <tr><th scope="row">{t("dueDate")}</th><td>{t("dueLast")}</td></tr>
            </tbody>
          </table>
          <p className="muted">{t("referenceNote")}</p>
        </Card>
        <Card icon="check" title={t("autogiroTitle")}>
          <p className="muted" style={{ margin: 0 }}>{settings?.autogiro ? t("autogiroBody") : t("autogiroOff")}</p>
          <ol className="muted" style={{ margin: 0, paddingLeft: 18 }}>
            <li>{t("autogiro1")}</li>
            <li>{t("autogiro2", { bankgiro: settings?.bankgiro ?? "" })}</li>
            <li>{t("autogiro3", { ref: fee?.payment_ref ?? "" })}</li>
          </ol>
        </Card>
      </div>
    </>
  );
}
