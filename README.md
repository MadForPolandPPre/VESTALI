# Insieme (placeholder name)

A non-commercial hackathon prototype about self-care and prevention in Italy's aging population. Young members track their habits for prevention and volunteer to help older members, who share their experience and get help staying safe.

Sections: Home, Aiuto e Volontariato, Storie, Notizie Salute, Prevenzione. Phase 1 contains only login, sign-up, navigation, the profile page and empty section pages.

Stack: Next.js 16 (App Router, TypeScript), Tailwind CSS 4, shadcn/ui, lucide-react, Supabase (Auth + Postgres with Row Level Security), zod.

## Setup

You need Node.js 20.9 or newer.

1. **Clone and install**

   ```bash
   git clone <repo-url>
   cd <repo-folder>
   npm install
   ```

2. **Prepare Supabase** (once per team; skip if someone already did it)
   - Create a project, preferably in an EU region.
   - Open the SQL Editor, paste the contents of `supabase/migrations/20261201120000_profiles.sql` and run it. (With the Supabase CLI you can run `supabase db push` instead.)
   - In the Authentication settings for the Email provider, turn off **Confirm email**. We only use synthetic accounts with fake addresses, which cannot receive a confirmation link.

3. **Add `.env.local`**

   ```bash
   cp .env.example .env.local
   ```

   Fill in the project URL and the publishable key (or the legacy anon key) from the Supabase dashboard. Never use the secret or `service_role` key in this app.

4. **Run**

   ```bash
   npm run dev
   ```

   Open http://localhost:3000. Other commands: `npm run build`, `npm run typecheck`.

## Where things are

- `app/(auth)/`: `/accedi` (login), `/registrati` (two-step sign-up) and the auth server actions.
- `app/(app)/`: pages behind login. One folder per section, plus `/profilo`.
- `components/shared/`: AppShell, PageHeader, Card, EmptyState. `components/ui/`: shadcn components.
- `lib/supabase/server.ts`: the Supabase client for server code. `proxy.ts`: session refresh and login redirect.
- `supabase/migrations/`: database changes.

Before contributing, read [AGENTS.md](AGENTS.md) and [DESIGN.md](DESIGN.md).

## Hackathon rules

- **Non-commercial:** no ads, sponsors, payments or money-based rewards.
- **Unbranded:** no company names or logos.
- **Open source** under a non-commercial license (PolyForm Noncommercial 1.0.0, see [LICENSE](LICENSE)).
- **Not a medical tool:** no diagnosis, no risk scores, no medication advice. It works alongside doctors and pharmacists, never instead of them.
- **Synthetic data only:** invented names, addresses and stories. Never real people's data.

## License

[PolyForm Noncommercial 1.0.0](LICENSE).
