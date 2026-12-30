import { Suspense } from "react";
import { getServerAuthContext } from "@/lib/supabase/server";
import AppShell from "@/components/AppShell";
import ReportEditorClient from "@/components/ReportEditorClient";

export default async function ReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { user, profile } = await getServerAuthContext();

  return (
    <AppShell userEmail={user?.email} initialProfile={profile}>
      <Suspense fallback={<div className="py-12 text-center text-sm text-slate-500">Loading report...</div>}>
        <ReportEditorClient reportId={id} />
      </Suspense>
    </AppShell>
  );
}
