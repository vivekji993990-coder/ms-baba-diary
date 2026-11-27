# M/S BABA DIARY — online web app starter

This is a mobile-friendly React + Supabase starter. It is **not yet a complete production billing app**. The current UI includes login, a retailer summary, and initial admin landing screen.

## Important security notes
- Never commit `.env`, database passwords, Supabase secret keys, or service-role keys.
- The browser may contain only the Supabase Project URL and publishable/anon key.
- The Edge Functions require `SUPABASE_SERVICE_ROLE_KEY` as a server-side secret.
- Before real use, review and test every RLS policy and Edge Function. Have a trusted adult/qualified developer review deployment and access controls.
- The retailer login function maps Retailer ID to the phone number stored on the retailer row, then verifies the password with Supabase Auth. Phone confirmation is set during admin-created account setup. Configure your project’s phone auth settings accordingly.

## Local setup
1. Copy `.env.example` to `.env`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Run `npm install` then `npm run dev`.

## Deploy
Deploy the repository to a static host such as Vercel. Add the two `VITE_` variables in the host's environment settings. Do not add the service-role key to Vercel's browser environment variables; it belongs only in Supabase Edge Function secrets.

## Supabase Edge Functions
Deploy `retailer-login` and `admin-create-retailer` using the Supabase CLI. Set `SUPABASE_SERVICE_ROLE_KEY` as an Edge Function secret. Do not expose it to the frontend.

## Current database assumptions
The SQL setup already created `retailers`, `profiles`, `orders`, `payments`, `crate_transactions`, and the related tables. `retailers.phone` must contain a unique, valid phone number for each retailer. Add a unique index after checking for duplicates:

```sql
create unique index if not exists retailers_phone_unique
on public.retailers(phone) where phone is not null;
```

Create the first admin through Supabase Authentication, then insert that user's profile using the SQL Editor as the project owner:

```sql
insert into public.profiles (id, role, retailer_id)
values ('AUTH_USER_UUID_HERE', 'admin', null);
```

Do not run that insert until you have created the admin Auth user and copied its actual UUID. Never share the UUID or credentials publicly.
