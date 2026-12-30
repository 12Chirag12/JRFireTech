import { createServerSupabase } from "@/lib/supabase/server";
import AppShell from "@/components/AppShell";
import MasterReportClient from "@/components/MasterReportClient";

export default async function MasterReportPage() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <AppShell userEmail={user?.email}>
      <MasterReportClient />
    </AppShell>
  );
}
