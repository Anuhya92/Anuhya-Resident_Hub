import { Icon } from "@/components/Icon";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="auth-wrap">
      <div className="auth-card">
        <div className="auth-logo">
          <Icon name="building" size={30} />
          Resident Hub
        </div>
        {children}
      </div>
    </main>
  );
}
