"use client";
import { useTranslations } from "next-intl";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { deleteRow } from "./actions";

export function DeleteButton({ table, id }: { table: string; id: string | number }) {
  const t = useTranslations("admin");
  return (
    <ActionForm action={deleteRow} className="inline-form">
      <input type="hidden" name="table" value={table} />
      <input type="hidden" name="id" value={String(id)} />
      <SubmitButton className="btn d sm">{t("delete")}</SubmitButton>
    </ActionForm>
  );
}
