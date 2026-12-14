import { getLocale, getTranslations } from "next-intl/server";
import { Card, Chip, Empty, PageHead } from "@/components/ui/Card";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import type { Machine } from "@/lib/types";
import { addMachine, setMachineStatus, setReportStatus } from "@/app/(admin)/admin/actions";
import { DeleteButton } from "@/app/(admin)/admin/Delete";

export async function AdminMachines({ embed = false }: { embed?: boolean }) {
  await requireAdmin("machines");
  const t = await getTranslations("admin");
  const tl = await getTranslations("laundry");
  const locale = await getLocale();
  const db = await createClient();
  const [{ data: ms }, { data: rs }] = await Promise.all([
    db.from("laundry_machines").select("*").order("sort"),
    db.from("machine_reports").select("*, laundry_machines(name)").order("created_at", { ascending: false }).limit(30),
  ]);
  return (
    <>
      {!embed && <PageHead title={t("machinesTitle")} sub={t("machinesSub")} />}
      <div className="grid2">
        <Card icon="wrench" title={t("machines")}>
          <div className="list">
            {((ms ?? []) as Machine[]).map((m) => (
              <div className="li" key={m.id} style={{ flexWrap: "wrap" }}>
                <div className="grow"><b>{m.name}</b> <Chip kind={m.status === "ok" ? "good" : "bad"}>{tl(`machine.${m.status}`)}</Chip></div>
                <DeleteButton table="laundry_machines" id={m.id} />
                <ActionForm action={setMachineStatus} className="wrap-row" >
                  <input type="hidden" name="id" value={m.id} />
                  <select className="t" name="status" defaultValue={m.status} aria-label={t("status.label")}>
                    {(["ok", "out_of_order", "maintenance"] as const).map((s) => <option key={s} value={s}>{tl(`machine.${s}`)}</option>)}
                  </select>
                  <input className="t" name="note" placeholder={t("note")} defaultValue={m.note ?? ""} />
                  <SubmitButton className="btn sm">{t("save")}</SubmitButton>
                </ActionForm>
              </div>
            ))}
          </div>
          <ActionForm action={addMachine} resetOnSuccess>
            <b>{t("addMachine")}</b>
            <label className="f">{t("name")}<input className="t" name="name" required /></label>
            <label className="f">{t("type")}<select className="t" name="kind">{["washer", "dryer", "drying_cabinet", "other"].map((k) => <option key={k} value={k}>{tl(`kind.${k}`)}</option>)}</select></label>
            <SubmitButton className="btn s">{t("add")}</SubmitButton>
          </ActionForm>
        </Card>
        <Card icon="warning" title={t("reports")}>
          {(rs ?? []).length === 0 ? <Empty>{t("none")}</Empty> : (
            <div className="list">
              {(rs ?? []).map((r: { id: string; description: string; status: string; flat_id: number | null; created_at: string; laundry_machines: { name: string } | null }) => (
                <div className="li" key={r.id} style={{ flexWrap: "wrap" }}>
                  <div className="grow"><b>{r.laundry_machines?.name}</b> · {t("flat")} {r.flat_id ?? "–"}<div className="muted">{r.description}</div><div className="muted">{formatDateTime(r.created_at, locale)}</div></div>
                  <ActionForm action={setReportStatus} className="wrap-row">
                    <input type="hidden" name="id" value={r.id} />
                    <select className="t" name="status" defaultValue={r.status}>{(["open", "in_progress", "resolved"] as const).map((s) => <option key={s} value={s}>{tl(`reportStatus.${s}`)}</option>)}</select>
                    <SubmitButton className="btn sm">{t("save")}</SubmitButton>
                  </ActionForm>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
