import { AdminAuthGate } from "@/components/admin/AdminAuthGate";
import { StudioApp } from "@/components/admin/StudioApp";

export const metadata = { title: "RADAR Studio", robots: { index: false, follow: false, noarchive: true, nosnippet: true } };

export default function AdminPage() {
  return (
    <AdminAuthGate>
      <StudioApp />
    </AdminAuthGate>
  );
}
