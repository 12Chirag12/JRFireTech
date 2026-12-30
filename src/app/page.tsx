import { createServerSupabase } from "@/lib/supabase/server";
import AppShell from "@/components/AppShell";
import DashboardClient from "@/components/DashboardClient";

export default async function HomePage() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <AppShell userEmail={user?.email}>
      <DashboardClient />
    </AppShell>
  );
}
