"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { MoreVertical, Pencil, Trash2 } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { deleteMessage, editMessage } from "./actions";

/** WhatsApp-style message menu: edit (own message, 15 minutes) and delete. */
export function MessageMenu({ id, body, canEdit, canDelete }: { id: string; body: string; canEdit: boolean; canDelete: boolean }) {
  const t = useTranslations("messages");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);

  if (editing) {
    return (
      <div className="edit-box">
        <ActionForm action={async (p, fd) => { const r = await editMessage(p, fd); if (r?.ok) setEditing(false); return r; }} className="edit-form">
          <input type="hidden" name="id" value={id} />
          <label style={{ flex: 1, minWidth: 0, display: "flex" }}>
            <span className="sr-only">{t("edit")}</span>
            <input className="t" name="body" defaultValue={body} required maxLength={500} autoFocus autoComplete="off" style={{ width: "100%" }} />
          </label>
          <SubmitButton className="btn">{t("save")}</SubmitButton>
          <button type="button" className="link" onClick={() => setEditing(false)}>{t("cancel")}</button>
        </ActionForm>
      </div>
    );
  }
  return (
    <div className="msg-menu" ref={box}>
      <button type="button" className="pinbtn" aria-haspopup="menu" aria-expanded={open} aria-label={t("more")} onClick={() => setOpen((o) => !o)}>
        <MoreVertical size={16} aria-hidden />
      </button>
      {open && (
        <div className="menu-pop" role="menu">
          {canEdit && (
            <button type="button" role="menuitem" onClick={() => { setOpen(false); setEditing(true); }}>
              <Pencil size={14} aria-hidden /> {t("edit")}
            </button>
          )}
          {canDelete && (
            <ActionForm action={deleteMessage} className="inline-form">
              <input type="hidden" name="id" value={id} />
              <button type="submit" role="menuitem" className="danger" onClick={(e) => { if (!confirm(t("confirmDelete"))) e.preventDefault(); }}>
                <Trash2 size={14} aria-hidden /> {t("delete")}
              </button>
            </ActionForm>
          )}
        </div>
      )}
    </div>
  );
}
