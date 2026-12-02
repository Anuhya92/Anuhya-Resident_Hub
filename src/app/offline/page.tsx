export const metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main className="auth-wrap">
      <div className="auth-card">
        <h1 style={{ fontSize: 22 }}>Du är offline · You are offline</h1>
        <p className="muted">Kontrollera din anslutning och försök igen. · Check your connection and try again.</p>
      </div>
    </main>
  );
}
