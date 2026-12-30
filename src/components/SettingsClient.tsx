"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Loader2, Save, ShieldAlert, ShieldCheck, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { UserProfile, UserRole } from "@/lib/types";
import { useProfile } from "./ProfileContext";

export default function SettingsClient() {
  const supabase = useMemo(() => createClient(), []);
  const { profile, isAdmin, refreshProfile } = useProfile();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [error, setError] = useState("");

  const [orgName, setOrgName] = useState("HESA ONE LLP");
  const [orgAddress, setOrgAddress] = useState(
    "501, Kudan Saiwadi, Pachamarg, Next to CISF Colony, Boisar (West)"
  );
  const [orgEmail, setOrgEmail] = useState("jituhesaonellp@gmail.com");
  const [orgContact, setOrgContact] = useState("9673786820");
  const [nearDueDays, setNearDueDays] = useState("15");

  const [team, setTeam] = useState<UserProfile[]>([]);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data, error: err } = await supabase
        .from("app_settings")
        .select("*")
        .eq("org_key", "default")
        .maybeSingle();
      if (err) throw err;
      if (data) {
        setOrgName(data.org_name);
        setOrgAddress(data.org_address);
        setOrgEmail(data.org_email);
        setOrgContact(data.org_contact);
        setNearDueDays(String(data.near_due_days));
      }

      if (isAdmin) {
        const { data: teamData, error: teamErr } = await supabase
          .from("profiles")
          .select("*")
          .order("created_at", { ascending: true });
        if (teamErr) throw teamErr;
        setTeam((teamData ?? []) as UserProfile[]);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load settings.");
    } finally {
      setLoading(false);
    }
  }, [supabase, isAdmin]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    setError("");
    setSavedMsg("");
    try {
      const days = Math.max(1, Math.min(365, Number(nearDueDays) || 15));
      const { error: upErr } = await supabase.from("app_settings").upsert(
        {
          org_key: "default",
          org_name: orgName.trim(),
          org_address: orgAddress.trim(),
          org_email: orgEmail.trim(),
          org_contact: orgContact.trim(),
          near_due_days: days,
        },
        { onConflict: "org_key" }
      );
      if (upErr) throw upErr;
      setSavedMsg("Settings saved to Supabase!");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateMember(
    member: UserProfile,
    updates: Partial<Pick<UserProfile, "role" | "is_active">>
  ) {
    setError("");
    setSavedMsg("");
    const { error: updErr } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", member.id);
    if (updErr) {
      setError(updErr.message);
      return;
    }
    setSavedMsg(`Updated ${member.full_name || member.email}.`);
    await loadSettings();
    await refreshProfile();
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-red-600" /> Loading settings...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings &amp; Team Roles</h1>
        <p className="text-sm text-slate-600">
          Manage Near-Due alert window, HESA ONE LLP letterhead, and Admin (Mama) vs Staff permissions.
        </p>
      </div>

      {!isAdmin && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <ShieldAlert className="h-5 w-5 shrink-0 text-amber-700" />
          <span>
            You are signed in as <strong>Staff</strong>. Only an <strong>Admin (Mama)</strong> can edit company settings or manage team roles.
          </span>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {savedMsg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4" />
          {savedMsg}
        </div>
      )}

      {/* Company & Alert Settings */}
      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <h2 className="text-base font-bold text-slate-900">
          Organization &amp; Alert Configuration
        </h2>

        <div>
          <label htmlFor="near-due-days" className="mb-1 block text-xs font-bold text-slate-700">
            Near-Due Pop-up Alert Threshold (Days before due date)
          </label>
          <input
            id="near-due-days"
            type="number"
            min={1}
            max={365}
            required
            disabled={!isAdmin}
            value={nearDueDays}
            onChange={(e) => setNearDueDays(e.target.value)}
            className="w-40 rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
          />
          <p className="mt-1 text-xs text-slate-500">
            Any AMC visit, Extinguisher Due on, or HPT Due within this many days (or overdue)
            will pop up automatically on the Dashboard until checked Done.
          </p>
        </div>

        <hr className="border-slate-200" />

        <div>
          <label htmlFor="org-name" className="mb-1 block text-xs font-bold text-slate-700">
            Company Name (Letterhead)
          </label>
          <input
            id="org-name"
            type="text"
            required
            disabled={!isAdmin}
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
          />
        </div>

        <div>
          <label htmlFor="org-addr" className="mb-1 block text-xs font-bold text-slate-700">
            Company Address
          </label>
          <textarea
            id="org-addr"
            rows={2}
            disabled={!isAdmin}
            value={orgAddress}
            onChange={(e) => setOrgAddress(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="org-email" className="mb-1 block text-xs font-bold text-slate-700">
              Email
            </label>
            <input
              id="org-email"
              type="email"
              disabled={!isAdmin}
              value={orgEmail}
              onChange={(e) => setOrgEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
          <div>
            <label htmlFor="org-contact" className="mb-1 block text-xs font-bold text-slate-700">
              Contact Number
            </label>
            <input
              id="org-contact"
              type="tel"
              disabled={!isAdmin}
              value={orgContact}
              onChange={(e) => setOrgContact(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
            />
          </div>
        </div>

        {isAdmin && (
          <div className="flex justify-end border-t border-slate-200 pt-4">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Settings
            </button>
          </div>
        )}
      </form>

      {/* Admin-only Team & Roles Management */}
      {isAdmin && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-2.5">
              <Users className="h-5 w-5 text-red-600" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Team Members &amp; Roles (Admin vs Staff)
                </h2>
                <p className="text-xs text-slate-600">
                  <strong>Admin (Mama)</strong> has full access including deleting reports/schedules &amp; managing staff.{" "}
                  <strong>Staff</strong> can check visits Done, fill/edit service reports, and export Master Reports.
                </p>
              </div>
            </div>
          </div>

          {/* Mobile Team Cards */}
          <div className="mt-4 space-y-3 md:hidden">
            {team.map((member) => {
              const isSelf = member.id === profile?.id;
              return (
                <div
                  key={member.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {member.full_name || "—"} {isSelf ? "(You)" : ""}
                      </p>
                      <p className="truncate text-xs text-slate-600">{member.email}</p>
                    </div>
                    <button
                      type="button"
                      disabled={isSelf}
                      onClick={() =>
                        handleUpdateMember(member, {
                          is_active: !member.is_active,
                        })
                      }
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold disabled:opacity-50 ${
                        member.is_active
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      <ShieldCheck className="h-3 w-3" />
                      {member.is_active ? "Active" : "Disabled"}
                    </button>
                  </div>
                  <div className="mt-2.5">
                    <select
                      aria-label={`Role for ${member.email}`}
                      value={member.role}
                      disabled={isSelf}
                      onChange={(e) =>
                        handleUpdateMember(member, {
                          role: e.target.value as UserRole,
                        })
                      }
                      className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold disabled:bg-slate-100"
                    >
                      <option value="admin">Admin (Mama)</option>
                      <option value="staff">Staff (Technician)</option>
                    </select>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                  <th className="py-2.5 pr-3">Name</th>
                  <th className="py-2.5 pr-3">Email</th>
                  <th className="py-2.5 pr-3">Role</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {team.map((member) => {
                  const isSelf = member.id === profile?.id;
                  return (
                    <tr key={member.id}>
                      <td className="py-3 pr-3 font-semibold text-slate-900">
                        {member.full_name || "—"}{" "}
                        {isSelf && (
                          <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                            You
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-600">{member.email}</td>
                      <td className="py-3 pr-3">
                        <select
                          aria-label={`Role for ${member.email}`}
                          value={member.role}
                          disabled={isSelf}
                          onChange={(e) =>
                            handleUpdateMember(member, {
                              role: e.target.value as UserRole,
                            })
                          }
                          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold disabled:bg-slate-100"
                        >
                          <option value="admin">Admin (Mama)</option>
                          <option value="staff">Staff (Technician)</option>
                        </select>
                      </td>
                      <td className="py-3">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() =>
                            handleUpdateMember(member, {
                              is_active: !member.is_active,
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition disabled:opacity-50 ${
                            member.is_active
                              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                              : "bg-red-100 text-red-700 hover:bg-red-200"
                          }`}
                        >
                          <ShieldCheck className="h-3 w-3" />
                          {member.is_active ? "Active" : "Disabled"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
