import Link from "next/link";
import { ShieldAlert, Database, KeyRound, CheckCircle2 } from "lucide-react";

export default function SetupPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12">
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-600 text-white">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Connect Supabase Cloud Database
            </h1>
            <p className="text-sm text-slate-600">
              HESA ONE LLP — AMC Schedule &amp; Fire Safety Service Portal
            </p>
          </div>
        </div>

        <p className="mt-6 text-sm leading-relaxed text-slate-700">
          This web app uses <strong>Supabase Postgres + Supabase Auth</strong> so all your
          AMC schedules, service reports, and near-due alerts stay synced in the cloud and
          ready for hosting on Vercel. Complete these 3 steps to activate your portal:
        </p>

        <ol className="mt-6 space-y-5">
          <li className="flex gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <Database className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div>
              <h2 className="font-semibold text-slate-900">
                1. Create a Supabase Project &amp; Run SQL Schema
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                In your Supabase Dashboard, open <strong>SQL Editor</strong> and run{" "}
                <code className="rounded bg-slate-200 px-1.5 py-0.5 text-xs">
                  supabase/schema.sql
                </code>{" "}
                (and optionally{" "}
                <code className="rounded bg-slate-200 px-1.5 py-0.5 text-xs">
                  supabase/seed.sql
                </code>{" "}
                to pre-load your 17 AMC clients &amp; Kokuyo Camlin Dec-26 reports).
              </p>
            </div>
          </li>

          <li className="flex gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div>
              <h2 className="font-semibold text-slate-900">
                2. Add Supabase Environment Variables
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Copy{" "}
                <code className="rounded bg-slate-200 px-1.5 py-0.5 text-xs">
                  .env.example
                </code>{" "}
                to{" "}
                <code className="rounded bg-slate-200 px-1.5 py-0.5 text-xs">
                  .env.local
                </code>{" "}
                (and add the same keys in Vercel Project Settings &rarr; Environment Variables):
              </p>
              <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
{`NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR-ANON-KEY`}
              </pre>
            </div>
          </li>

          <li className="flex gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <h2 className="font-semibold text-slate-900">
                3. Restart Server &amp; Sign In
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Restart{" "}
                <code className="rounded bg-slate-200 px-1.5 py-0.5 text-xs">
                  npm run dev
                </code>{" "}
                (or redeploy on Vercel) and sign in with your Mama / Staff Supabase account.
              </p>
            </div>
          </li>
        </ol>

        <div className="mt-8 flex justify-end">
          <Link
            href="/"
            className="rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700"
          >
            Check Connection &amp; Continue
          </Link>
        </div>
      </div>
    </main>
  );
}
