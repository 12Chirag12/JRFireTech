import { getServerAuthContext } from "@/lib/supabase/server";
import AppShell from "@/components/AppShell";
import ReportsListClient from "@/components/ReportsListClient";

export default async function ReportsPage() {
  const { user, profile } = await getServerAuthContext();

  return (
    <AppShell userEmail={user?.email} initialProfile={profile}>
      <ReportsListClient />
    </AppShell>
  );
}
