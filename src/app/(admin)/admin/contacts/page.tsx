import { redirect } from "next/navigation";

/** Old address: merged into another admin page. */
export default function ContactsRedirect() {
  redirect("/admin/community");
}
