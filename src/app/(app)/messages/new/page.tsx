import { getTranslations } from "next-intl/server";
import { Card, PageHead } from "@/components/ui/Card";
import { SectionTabs } from "@/components/shell/SectionTabs";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { requireActive } from "@/lib/auth";
import { startChat } from "../actions";
import { TOPICS } from "@/lib/chat";

export const metadata = { title: "New conversation" };

export default async function NewChatPage({ searchParams }: { searchParams: Promise<{ flat?: string; topic?: string }> }) {
  const profile = await requireActive();
  const t = await getTranslations("messages");
  const { flat, topic } = await searchParams;
  const floors = Array.from({ length: 7 }, (_, i) => i + 1);
  return (
    <>
      <PageHead title={t("newTitle")} sub={t("newSub")} />
      <SectionTabs />
      <div className="grid2">
        <Card icon="messages" title={t("newChat")}>
          <ActionForm action={startChat}>
            <label className="f">
              {t("topic")}
              <select className="t" name="topic" required defaultValue={topic && (TOPICS as readonly string[]).includes(topic) ? topic : ""}>
                <option value="" disabled>{t("chooseTopic")}</option>
                {TOPICS.map((x) => <option key={x} value={x}>{t(`topics.${x}`)}</option>)}
              </select>
            </label>
            <label className="f">
              {t("toFlats")}
              <select className="t" name="flats" defaultValue={flat ?? ""}>
                <option value="">{t("noFlat")}</option>
                {floors.map((f) => (
                  <optgroup key={f} label={t("floor", { floor: f })}>
                    {[1, 2, 3, 4].map((n) => f * 100 + n).filter((n) => n !== profile.flat_id).map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <label className="check">
              <input type="checkbox" name="board" />
              <span>{t("includeBoard")}</span>
            </label>
            <label className="f">
              {t("subject")}
              <input className="t" name="subject" maxLength={120} placeholder={t("subjectPlaceholder")} />
            </label>
            <label className="f">
              {t("message")}
              <textarea className="t" name="body" required maxLength={2000} placeholder={t("messagePlaceholder")} />
            </label>
            <SubmitButton className="btn">{t("send")}</SubmitButton>
          </ActionForm>
        </Card>
        <Card icon="lock" title={t("howItWorks")}>
          <ul className="muted" style={{ margin: 0, paddingLeft: 18 }}>
            <li>{t("how1", { flat: profile.flat_id ?? "–" })}</li>
            <li>{t("how2")}</li>
            <li>{t("how3")}</li>
            <li>{t("how4")}</li>
          </ul>
        </Card>
      </div>
    </>
  );
}
