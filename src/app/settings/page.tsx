import { getServerAuthContext } from "@/lib/supabase/server";
import AppShell from "@/components/AppShell";
import SettingsClient from "@/components/SettingsClient";

export default async function SettingsPage() {
  const { user, profile } = await getServerAuthContext();

  return (
    <AppShell userEmail={user?.email} initialProfile={profile}>
      <SettingsClient />
    </AppShell>
  );
}
