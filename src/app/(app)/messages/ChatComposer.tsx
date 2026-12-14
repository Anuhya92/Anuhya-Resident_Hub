"use client";
import { useTranslations } from "next-intl";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { sendMessage } from "./actions";

/** Message box. Enter sends. `asBoard` is set when a board member answers a direct message to the board. */
export function ChatComposer({ roomId, placeholder, asBoard = false }: { roomId: string; placeholder: string; asBoard?: boolean }) {
  const t = useTranslations("messages");
  return (
    <ActionForm action={sendMessage} resetOnSuccess className="composer" key={roomId}>
      <input type="hidden" name="room_id" value={roomId} />
      {asBoard && <input type="hidden" name="as_board" value="on" />}
      <label className="grow" style={{ display: "flex", flex: 1, minWidth: 0 }}>
        <span className="sr-only">{t("message")}</span>
        <input className="t" name="body" required maxLength={500} placeholder={placeholder} autoComplete="off" style={{ width: "100%" }} />
      </label>
      <SubmitButton className="btn">{t("send")}</SubmitButton>
    </ActionForm>
  );
}
