import { redirect } from "next/navigation";

/** Old address: merged into another admin page. */
export default function MachinesRedirect() {
  redirect("/admin/laundry");
}
