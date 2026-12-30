import { createServerSupabase } from "@/lib/supabase/server";
import AppShell from "@/components/AppShell";
import ScheduleClient from "@/components/ScheduleClient";

export default async function SchedulePage() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <AppShell userEmail={user?.email}>
      <ScheduleClient />
    </AppShell>
  );
}
