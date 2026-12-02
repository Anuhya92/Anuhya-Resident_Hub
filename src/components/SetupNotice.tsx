/** Shown when the Supabase environment variables are missing (fresh deployment). */
export function SetupNotice() {
  return (
    <div className="stack">
      <h1 style={{ fontSize: 22 }}>Almost there</h1>
      <p>Resident Hub is deployed, but it is not connected to a database yet.</p>
      <p className="muted">
        Add <span className="kbd">NEXT_PUBLIC_SUPABASE_URL</span> and <span className="kbd">NEXT_PUBLIC_SUPABASE_ANON_KEY</span> in the
        Vercel project settings (Settings → Environment Variables), then redeploy. See the README for all steps.
      </p>
    </div>
  );
}
