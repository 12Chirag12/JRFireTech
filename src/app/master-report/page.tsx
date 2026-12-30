import { getServerAuthContext } from "@/lib/supabase/server";
import AppShell from "@/components/AppShell";
import MasterReportClient from "@/components/MasterReportClient";

export default async function MasterReportPage() {
  const { user, profile } = await getServerAuthContext();

  return (
    <AppShell userEmail={user?.email} initialProfile={profile}>
      <MasterReportClient />
    </AppShell>
  );
}
