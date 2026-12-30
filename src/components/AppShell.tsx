"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Flame,
  LayoutDashboard,
  CalendarClock,
  ClipboardList,
  FileSpreadsheet,
  Settings,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  UserCheck,
  Ban,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { UserProfile } from "@/lib/types";
import { ProfileProvider } from "./ProfileContext";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/schedule", label: "AMC Schedule", icon: CalendarClock },
  { href: "/reports", label: "Service Reports", icon: ClipboardList },
  { href: "/master-report", label: "Master Report", icon: FileSpreadsheet },
  { href: "/settings", label: "Settings & Team", icon: Settings },
];

export default function AppShell({
  userEmail,
  initialProfile,
  children,
}: {
  userEmail?: string;
  initialProfile?: UserProfile | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(
    initialProfile ?? null
  );
  const [profileLoading, setProfileLoading] = useState(
    initialProfile === undefined
  );

  const loadProfile = useCallback(async () => {
    setProfileLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setProfile(null);
        return;
      }
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();
      setProfile((data as UserProfile) ?? null);
    } finally {
      setProfileLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    if (initialProfile === undefined) {
      loadProfile();
    }
  }, [initialProfile, loadProfile]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const isAdmin = profile?.role === "admin" && profile?.is_active !== false;

  if (!profileLoading && profile && !profile.is_active) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-slate-100 p-4">
        <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-8 text-center shadow-lg">
          <Ban className="mx-auto h-12 w-12 text-red-600" />
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Account Deactivated
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Your staff access ({profile.email}) is currently disabled. Please ask
            the Admin (Mama) to re-enable your account in Settings &amp; Team.
          </p>
          <button
            type="button"
            onClick={handleSignOut}
            className="mt-6 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Sign Out
          </button>
        </div>
      </main>
    );
  }

  return (
    <ProfileProvider
      value={{
        profile,
        isAdmin,
        loading: profileLoading,
        refreshProfile: loadProfile,
      }}
    >
      <div className="flex min-h-dvh flex-col bg-slate-50 lg:flex-row">
        {/* Sticky Mobile Header */}
        <header className="no-print sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-600 text-white shadow-xs">
              <Flame className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900">
                HESA ONE LLP
              </p>
              <p className="truncate text-[11px] text-slate-500">
                Fire Safety AMC Portal
              </p>
            </div>
          </Link>
          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
            onClick={() => setMobileOpen((o) => !o)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </header>

        {/* Mobile Drawer Backdrop */}
        {mobileOpen && (
          <div
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
            className="no-print fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-[2px] lg:hidden"
          />
        )}

        {/* Sidebar Drawer (mobile) / Sticky Rail (laptop+) */}
        <aside
          className={`no-print fixed inset-y-0 left-0 z-40 flex w-72 max-w-[82vw] flex-col border-r border-slate-800 bg-slate-900 text-slate-100 shadow-2xl transition-transform duration-200 lg:sticky lg:top-0 lg:z-10 lg:h-dvh lg:w-64 lg:shrink-0 lg:translate-x-0 lg:shadow-none ${
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-600 text-white shadow">
                <Flame className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-base font-bold tracking-tight text-white">
                  HESA ONE LLP
                </p>
                <p className="truncate text-xs text-slate-400">
                  AMC &amp; Fire Inspection
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close sidebar"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav aria-label="Main navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[44px] items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
                    active
                      ? "bg-red-600 text-white shadow-sm"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-slate-800 p-4">
            <div className="mb-3 rounded-lg bg-slate-800/80 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold text-white">
                  {profile?.full_name || userEmail || profile?.email || "Signed In"}
                </span>
                {profile && (
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                      isAdmin
                        ? "bg-red-600 text-white"
                        : "bg-slate-700 text-slate-200"
                    }`}
                  >
                    {isAdmin ? (
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <UserCheck className="h-3 w-3" aria-hidden="true" />
                    )}
                    {profile.role}
                  </span>
                )}
              </div>
              {(userEmail || profile?.email) && (
                <p className="mt-0.5 truncate text-[11px] text-slate-400">
                  {profile?.email || userEmail}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </aside>

        {/* Main Content (min-w-0 prevents wide tables from blowing out flex width!) */}
        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 lg:px-8 lg:py-7">
            {children}
          </div>
        </main>
      </div>
    </ProfileProvider>
  );
}
