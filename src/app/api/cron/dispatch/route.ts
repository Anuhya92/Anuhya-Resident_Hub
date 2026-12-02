import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { dispatchQueued } from "@/lib/dispatch";

export const dynamic = "force-dynamic";

/** Called every 5 minutes (Vercel Cron or Supabase pg_cron). Releases no-shows, queues reminders, sends push and email. */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const db = createAdminClient();
  const { data: jobs, error } = await db.rpc("run_laundry_jobs");
  const sent = await dispatchQueued();
  return NextResponse.json({ ok: !error, jobs, sent, error: error?.message });
}
