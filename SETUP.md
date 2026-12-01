# WILD Hub v2: setup

This is a Next.js app with a Supabase database, logins and security rules, hosted on Vercel.
Setup takes about 20 minutes, and you only do it once.

## 1. Supabase (the database)
1. Go to https://supabase.com, sign up with GitHub, and click **New project**.
   - Name: `wild-hub` · Region: **Mumbai (ap-south-1)** · Use a strong database password (save it in your password manager).
2. When the project is ready, open **SQL Editor → New query**. Paste in and **Run** these files one at a time, in order:
   1. `supabase/migrations/0001_schema.sql` (tables and security rules)
   2. `supabase/migrations/0002_import_from_sheet.sql` (your current data from the sheet)
   3. `supabase/migrations/0003_functions.sql`
3. **Authentication → Sign In / Providers → Email**: keep it ON, and turn **"Allow new users to sign up" OFF**. Only admins can invite people.
4. **Authentication → URL Configuration**:
   - Site URL: `https://wildhub.vercel.app`
   - Redirect URLs: add `https://wildhub.vercel.app/**`
5. **Project Settings → API**: copy the **Project URL**, the **anon public** key and the **service_role** key. The service_role key is secret, so never paste it anywhere except Vercel.

## 2. Make yourself the first admin
1. **Authentication → Users → Add user → Send invitation**, and enter your email.
2. **SQL Editor**, then run (with your email):
   ```sql
   update public.profiles set role = 'admin', full_name = 'Bassam' where email = 'YOUR-EMAIL@gmail.com';
   ```
3. Open the invite email and set your password. This works once step 3 is done.

## 3. GitHub + Vercel
1. Install **GitHub Desktop** and sign in.
2. **File → Add local repository →** choose `D:\WILD\hub-app`. When it says it isn't a repository, click **create a repository**.
3. **Publish repository**: name it `wild-hub-v2` and keep **Private** ticked.
4. Vercel → **Add New → Project →** import `wild-hub-v2`. The framework is detected automatically as Next.js.
5. Before you deploy, open **Environment Variables** and add:
   | Name | Value |
   |---|---|
   | NEXT_PUBLIC_SUPABASE_URL | Project URL |
   | NEXT_PUBLIC_SUPABASE_ANON_KEY | anon public key |
   | SUPABASE_SERVICE_ROLE_KEY | service_role key |
   | NEXT_PUBLIC_SITE_URL | the address Vercel gives you (later wildhub.vercel.app) |
   | ENQUIRY_ALLOWED_ORIGINS | your website address, e.g. https://wild-website.vercel.app |
6. Click **Deploy**. Then copy the Vercel address into Supabase's **Site URL** and **Redirect URLs** (step 1.4).

## 4. Every update after that
Open GitHub Desktop, check the changed files, write a short summary, click **Commit to main**, then **Push origin**. Vercel redeploys in about a minute.

## What's protected and how
- **Passwords** are handled by Supabase Auth: stored hashed, with login rate limits and expiring sessions in secure cookies. Your app never sees a password.
- **Row-level security** is enforced inside the database. Crew can't read budgets, money, leads, stock or other people's pay, even if they tamper with the app.
- **Crew actions** (apply for a job, withdraw, update a task) go through checked database functions. Crew can't write anything directly.
- **The service key** stays on the server only. It's used for invites and for the website form.
- **Website enquiries** only accept requests from your own site, have a honeypot field to catch bots, and are limited to 5 per hour per visitor.
- **Activity log**: every change is recorded with who made it and when (the `audit_log` table).
- **Security headers** stop the Hub being framed by other sites (clickjacking) and force HTTPS. Search engines are told not to index it.
