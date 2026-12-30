import { createServerSupabase } from "@/lib/supabase/server";
import AppShell from "@/components/AppShell";
import ReportsListClient from "@/components/ReportsListClient";

export default async function ReportsPage() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <AppShell userEmail={user?.email}>
      <ReportsListClient />
    </AppShell>
  );
}
