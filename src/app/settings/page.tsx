import { createServerSupabase } from "@/lib/supabase/server";
import AppShell from "@/components/AppShell";
import SettingsClient from "@/components/SettingsClient";

export default async function SettingsPage() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <AppShell userEmail={user?.email}>
      <SettingsClient />
    </AppShell>
  );
}
