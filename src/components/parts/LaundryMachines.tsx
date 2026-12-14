import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { Card, Chip, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/time";
import type { Machine } from "@/lib/types";

export async function LaundryMachines({ embed = false }: { embed?: boolean }) {
  await requireActive();
  const t = await getTranslations("laundry");
  const locale = await getLocale();
  const supabase = await createClient();
  const { data } = await supabase.from("laundry_machines").select("*").order("sort");
  const machines = (data ?? []) as Machine[];
  return (
    <>
      {!embed && <PageHead title={t("machinesTitle")} sub={t("machinesSub")} />}
      {!embed && <SectionTabs />}
      <div className="grid">
        {machines.map((m) => (
          <Card key={m.id} icon={m.status === "ok" ? "laundry" : "warning"} warn={m.status !== "ok"} title={m.name}>
            <Chip kind={m.status === "ok" ? "good" : "bad"}>{t(`machine.${m.status}`)}</Chip>
            <div className="muted">{t(`kind.${m.kind}`)}</div>
            {m.note && m.status !== "ok" && <div className="muted">{m.note}</div>}
            <div className="muted">{t("updated", { when: formatDateTime(m.updated_at, locale) })}</div>
            {m.status === "ok" && <Link className="link mt" href={`/laundry/machines?machine=${m.id}#report`}>{t("reportThis")} →</Link>}
          </Card>
        ))}
      </div>
    </>
  );
}
