# WILD Hub v2

The team app for WILD Productions: Next.js 14 (App Router, TypeScript) with Supabase (Postgres, Auth, row-level security), hosted on Vercel.

- `app/`: pages. `(hub)/` holds the signed-in area. `api/enquiry` receives website enquiries.
- `components/`: UI, including BudgetEditor, BudgetsBoard, Leads, Crew and Users.
- `lib/`: Supabase clients, budget maths, stock checks and formatting.
- `supabase/migrations/`: database schema, security rules and the data import.

To set it up, see **SETUP.md**. To run it locally: `npm install`, then `npm run dev` (needs a `.env.local` file; copy `.env.example`).
