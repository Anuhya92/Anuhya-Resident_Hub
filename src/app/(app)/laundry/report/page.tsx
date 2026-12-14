import { redirect } from "next/navigation";

/** Old address: fault reports are on the Machines page. */
export default async function ReportRedirect({ searchParams }: { searchParams: Promise<{ machine?: string }> }) {
  const { machine } = await searchParams;
  redirect(machine && /^[0-9a-f-]{36}$/i.test(machine) ? `/laundry/machines?machine=${machine}#report` : "/laundry/machines#report");
}
