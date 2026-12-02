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

## Guest mode

People can use part of the site without an account. The same rules apply on every page:

- **Guests can:** browse Home (guest version), read published stories, read Notizie (news, tips and articles) and Prevenzione, read what Aiuto is about, and use the emergency buttons.
- **Guests cannot:** post, react to, save or report stories; ask for or offer help; track habits; get AI advice; save news or mark them as read; open `/profilo`.
- Restricted actions **stay visible**: tapping them opens the "Serve un account" dialog instead of failing.
- The rules are enforced **on the server and in the database**, not only hidden in the interface.

Public pages are listed in `PUBLIC_PAGES` in `lib/supabase/proxy.ts`; every other page requires login (guests are sent to `/accedi` with a return-to link). Changing that list needs a pull request.

**In pages (Server Components):**

```ts
import { getOptionalUser } from "@/lib/auth";

const user = await getOptionalUser(); // null for guests
if (!user) return <GuestVersion />;
```

**In every Server Action that writes data:**

```ts
import { LOGIN_REQUIRED, requireUser } from "@/lib/auth";

const auth = await requireUser();
if (!auth) return LOGIN_REQUIRED; // { ok: false, loginRequired: true, error }
const { supabase, user } = auth;
```

**In client components, the login dialog:**

```tsx
import { useLoginRequired } from "@/components/shared/login-required-dialog";

const { askToLogin, loginDialog } = useLoginRequired();
<Button onClick={() => (isGuest ? askToLogin("per salvare le storie") : save())}>Salva</Button>
{loginDialog}
```

The reason completes the sentence "Accedi o crea un account …". After login or sign-up the person returns to the same page. Return-to links accept internal paths only: always build them with `withReturnTo()` / `safeReturnTo()` from `lib/return-to.ts`.

**Database:** guests use the public key with no session (Postgres role `anon`).

- Never add policies `to anon` or `to public` that write data. Write policies are `to authenticated` and check `auth.uid()`. Read-only public content can be readable by `anon` (today: published `news_curated` rows).
- New functions: `revoke execute ... from public, anon` and grant only to `authenticated`, unless guests really need them.
- Stories: read published stories through `published_stories()`, which never returns `author_id` (it returns `is_mine` instead), so "Anonimo" stories can't be linked to their author. The `stories` table is readable only by its author.

**Aiuto:** guests only see an explanation of how it works, **never help requests, names or neighborhoods**: that would expose vulnerable people.

**Per section:** Aiuto shows guests `AiutoGuest` (how it works + login dialog). Notizie is readable by guests: `NotizieGuestProvider` makes saving and read marks open the login dialog; `/notizie/salvati` still needs login.

## Content limits

- Not a medical tool: no diagnosis, no risk scores, no medication advice.
- Synthetic data only: invented people, places and stories.
- Non-commercial and unbranded: no ads, sponsors, payments or real company logos.
