import { getTranslations } from "next-intl/server";
import { Card, Empty, PageHead } from "@/components/ui/Card";
import { Icon } from "@/components/Icon";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

type Member = { id: string; name: string; role_title: string; flat_id: number | null; phone: string | null; email: string | null; consent: boolean };

export async function PeopleBoard({ embed = false }: { embed?: boolean }) {
  await requireActive();
  const t = await getTranslations("people");
  const supabase = await createClient();
  const { data } = await supabase.from("board_members").select("*").order("sort");
  const members = (data ?? []) as Member[];
  return (
    <>
      {!embed && <PageHead title={t("boardTitle")} sub={t("boardSub")} />}
      {!embed && <SectionTabs />}
      {members.length === 0 ? <Empty>{t("noBoard")}</Empty> : (
        <div className="grid">
          {members.map((m) => (
            <Card key={m.id} icon="user" title={m.name}>
              <div className="muted">{m.role_title}{m.flat_id ? ` · ${t("flat", { flat: m.flat_id })}` : ""}</div>
              {m.consent && m.phone && (
                <a className="link" href={`tel:${m.phone.replace(/[^\d+]/g, "")}`}><Icon name="phone" size={14} /> {m.phone}</a>
              )}
              {m.consent && m.email && (
                <a className="link" href={`mailto:${m.email}`}><Icon name="mail" size={14} /> {m.email}</a>
              )}
              {!m.consent && <div className="muted">{t("contactViaChat")}</div>}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
