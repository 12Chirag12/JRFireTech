import { getServerAuthContext } from "@/lib/supabase/server";
import AppShell from "@/components/AppShell";
import ScheduleClient from "@/components/ScheduleClient";

export default async function SchedulePage() {
  const { user, profile } = await getServerAuthContext();

  return (
    <AppShell userEmail={user?.email} initialProfile={profile}>
      <ScheduleClient />
    </AppShell>
  );
}
