# Rules for developers and AI assistants

These rules apply to every person and every AI assistant working in this repo. If you are an AI assistant, follow them even when a prompt does not repeat them.

## Before you start

1. Read [DESIGN.md](DESIGN.md) first: tokens, accessibility rules and shared components.
2. Read the hackathon rules in [README.md](README.md). They are not optional.

## Where you may work

- Work only inside your own section folder: `app/(app)/home`, `app/(app)/aiuto`, `app/(app)/storie`, `app/(app)/notizie` or `app/(app)/prevenzione`. Components used by only one section stay inside that section's folder.
- Do **not** change these without a pull request that the team reviews:
  - the shell and navigation (`components/shared/app-shell.tsx`, `app/(app)/layout.tsx`, `app/layout.tsx`),
  - authentication (`app/(auth)/`, `proxy.ts`, `lib/supabase/`),
  - the database schema (`supabase/migrations/`), including the `profiles` table,
  - design tokens (`app/globals.css`) and shared components (`components/shared/`, `components/ui/`).

## Building

- Reuse the shared components (`AppShell`, `PageHeader`, `Card`, `EmptyState`, `Button`, `Input`, `Label`, `Switch`) before creating new ones. Need another shadcn component? Add it with `npx shadcn@latest add <name>` and mention it in your pull request.
- Use only the color tokens from DESIGN.md. Never hard-code colors.
- For data, use `createClient()` from `lib/supabase/server.ts` in Server Components and Server Actions. Validate every input with zod on the server.
- User-facing text is in Italian, in plain words. Every form field has a visible label.

## Database

- Every new table goes in a new migration file in `supabase/migrations/` (name: `YYYYMMDDHHMMSS_description.sql`).
- **Every new table must enable Row Level Security and have policies in the same migration.** A table without RLS is readable by anyone.
- Views must use `with (security_invoker = true)` so they respect RLS.
- Never use the secret or `service_role` key in app code.

## Content limits

- Not a medical tool: no diagnosis, no risk scores, no medication advice.
- Synthetic data only: invented people, places and stories.
- Non-commercial and unbranded: no ads, sponsors, payments or real company logos.
