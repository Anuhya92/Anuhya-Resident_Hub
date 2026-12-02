import { Shell } from "@/components/shell/Shell";
import { SetupNotice } from "@/components/SetupNotice";
import { env } from "@/lib/env";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!env.isConfigured()) return <main className="auth-wrap"><div className="auth-card"><SetupNotice /></div></main>;
  return <Shell mode="admin">{children}</Shell>;
}
