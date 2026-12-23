# PlanCreate app

Media requests and workload for church teams and creative studios. Created to create.

- Next.js (App Router) on Vercel
- Supabase for the database, sign-in and privacy rules (`supabase/` holds the schema)

## Run locally
1. `npm install`
2. Copy `.env.example` to `.env.local`
3. `npm run dev` and open http://localhost:3000

## Stage 1 (this version)
Sign in by email link, start an account, Get started steps, and Setup: General, Team, Formats with deadlines, Ministries with budgets, Users, Look.

## Stage 2
Request form (multiple ministries, multiple air dates, too-soon dates become rush requests), campaigns list with calendar,
campaign page (status, designer, lead, deadlines and checklists with due dates, approval, discussion with inline YouTube/Vimeo/Drive proofs),
and My work / Team work.
