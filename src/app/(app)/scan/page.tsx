import { redirect } from "next/navigation";
import { requireActive } from "@/lib/auth";

/** The one sign in the laundry room (QR code + NFC tag) points here. */
export default async function ScanPage() {
  await requireActive();
  redirect("/laundry/check-in");
}
