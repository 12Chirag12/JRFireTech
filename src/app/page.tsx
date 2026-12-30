import { getServerAuthContext } from "@/lib/supabase/server";
import AppShell from "@/components/AppShell";
import DashboardClient from "@/components/DashboardClient";

export default async function HomePage() {
  const { user, profile } = await getServerAuthContext();

  return (
    <AppShell userEmail={user?.email} initialProfile={profile}>
      <DashboardClient />
    </AppShell>
  );
}
