import { getLocale, getTranslations } from "next-intl/server";
import { Card, Chip, Empty, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import type { Machine } from "@/lib/types";
import { reportMachine } from "../actions";

export const metadata = { title: "Report a machine" };

export default async function ReportPage({ searchParams }: { searchParams: Promise<{ machine?: string }> }) {
  await requireActive();
  const t = await getTranslations("laundry");
  const locale = await getLocale();
  const { machine } = await searchParams;
  const supabase = await createClient();
  const [{ data: machines }, { data: reports }] = await Promise.all([
    supabase.from("laundry_machines").select("*").order("sort"),
    supabase.from("machine_reports").select("*, laundry_machines(name)").order("created_at", { ascending: false }).limit(10),
  ]);
  return (
    <>
      <PageHead title={t("reportTitle")} sub={t("reportSub")} />
      <SectionTabs />
      <div className="grid2">
        <Card icon="warning" warn title={t("newReport")}>
          <ActionForm action={reportMachine} resetOnSuccess>
            <label className="f">
              {t("machineLabel")}
              <select className="t" name="machine_id" required defaultValue={machine ?? ""}>
                <option value="" disabled>{t("chooseMachine")}</option>
                {((machines ?? []) as Machine[]).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </label>
            <label className="f">
              {t("whatsWrong")}
              <textarea className="t" name="description" required minLength={3} maxLength={1000} placeholder={t("whatsWrongPlaceholder")} />
            </label>
            <SubmitButton className="btn d">{t("sendReport")}</SubmitButton>
          </ActionForm>
        </Card>
        <Card icon="log" title={t("myReports")}>
          {(reports ?? []).length === 0 ? <Empty>{t("noReports")}</Empty> : (
            <div className="list">
              {(reports ?? []).map((r: { id: string; description: string; status: string; created_at: string; laundry_machines: { name: string } | null }) => (
                <div className="li" key={r.id}>
                  <div className="grow">
                    <b>{r.laundry_machines?.name}</b>
                    <div className="muted">{r.description}</div>
                    <div className="muted">{formatDateTime(r.created_at, locale)}</div>
                  </div>
                  <Chip kind={r.status === "resolved" ? "good" : "yours"}>{t(`reportStatus.${r.status}`)}</Chip>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
