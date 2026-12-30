# HESA ONE LLP (JR Fire Tech) — AMC Schedule & Service Report Portal

A cloud-backed Next.js + Supabase web application built from your AMC Schedule PDF and HESA ONE LLP Service Report Word documents.

## Features
- **Dashboard Near-Due Pop-up**: Automatically pops up urgent & overdue AMC Visits, Extinguisher `Due on`, and `HPT Due` alerts (configurable window, default 15 days). The pop-up remains active until items are checked / marked **Done**.
- **Structured AMC Schedule**: Categorized into **Monthly**, **Quarterly**, **Half-Yearly**, **Yearly**, and **Custom** tabs with interactive Done checkboxes (auto-logging completion history & advancing the next due date), plus Add / Edit / Delete on every row.
- **Digital Service Report Forms**: Supports all 11 inspection tables (`Fire Extinguishers` including **`HPT on`** before `HPT Due`, `Fire Hydrant Pump Inspection`, `Fire Brigade Point Inspection`, `Safety Shower`, `Fire Hydrant Box Inspection`, `Fire Hydrant Point Inspection`, `Hose Reel & Drum Inspection`, `Fire Alarm Hooter Status`, `Fire Manual Call Point`, `Smoke Detector`, and `Beam Detector Inspection`) with exact column labels, row-level Edit & Delete, and Print / Save as PDF in official HESA ONE LLP layout.
- **Master Report & Excel Export**: Consolidated searchable/filterable view across all clients, units/plots, and sections, with multi-sheet `.xlsx` Excel export.
- **Supabase Auth & Postgres**: Protected login for Mama & Staff, cloud-hosted data ready for Vercel deployment.

## Setup (Supabase + Vercel)
1. **Create a Supabase Project** at [supabase.com](https://supabase.com).
2. In Supabase **SQL Editor**, run [`supabase/schema.sql`](supabase/schema.sql).
3. Optionally run [`supabase/seed.sql`](supabase/seed.sql) in SQL Editor (or click **Import HESA ONE LLP Data** inside the Dashboard after signing in).
4. Copy `.env.example` to `.env.local` and set:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
5. Run locally:
   ```bash
   npm install
   npm run dev
   ```
6. **Deploy to Vercel**: Push this repository to GitHub (or deploy via Vercel CLI), add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in Vercel Project Environment Variables, and deploy!
