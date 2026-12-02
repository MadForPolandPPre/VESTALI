# Prevenzione

The page shows the free screening tests and adult vaccines that the national health service (SSN) offers by age. Each person can save a personal reminder for any of them.

## What the page shows

- **I tuoi promemoria**: the user's saved reminders, most urgent first. Each one shows a status (È il momento, Si avvicina, In programma, Fatto, Oltre l'età del programma), the last and next month, and an "Aggiungi al calendario" button.
- **Screening gratuiti**: breast (mammografia), cervix (Pap test, test HPV) and bowel (sangue occulto) screening, with national ages and intervals.
- **Vaccini per adulti**: flu, COVID-19, pneumococcus, shingles (herpes zoster) and the 10-year diphtheria-tetanus-pertussis booster.

Items that apply at the user's age come first, labelled "Previsto alla tua età". The age comes from the birth date in `profiles`. The profile has no sex field, so women-only screening tests are shown to everyone with the label "Solo per le donne". Items for other ages are listed in a section the user can open, unless the user has a reminder for one of them.

Ages are the national ones. A note on the page says that some Regions invite earlier or for longer.

## Reminders

The user picks the month and year of the last test or vaccine. The next date is worked out in `_lib/schedule.ts` from the item's schedule in `_lib/catalog.ts`:

| Schedule | Items | Next date |
| --- | --- | --- |
| Every N months | Screening tests, tetanus booster | Last date + N months |
| Autumn | Flu, COVID-19 | October of the next season. From October to February, if this season's dose is missing, the status is "È il momento". |
| Once | Pneumococcus, shingles | No next date. A note says the doctor decides whether another dose is needed. |

If the next screening date falls after the age covered by the national program, the reminder says so instead of "È il momento". For the Pap test, it says that from age 30 screening continues with the HPV test.

"Aggiungi al calendario" downloads a calendar file (`.ics`) from `calendario/[item]/route.ts`. It is an all-day event on the first day of the due month, with an alert at 9:00. The file is built only for the logged-in user's own reminder, and only when the next date is in the future.

## Database

Migration `supabase/migrations/20261203010000_prevenzione.sql` creates `prevention_reminders`: one row per user and item, with the month of the last test or vaccine (`last_done`, always the first day of the month). Row Level Security lets each user read, add, change and remove only their own rows. These are health-related personal data: use only invented test accounts.

**Run this migration on the Supabase project before using the page.** Without it, the page still shows all the information, but the reminders section says it can't load them. The server log says `[prevenzione] Could not load prevention_reminders (has the Prevenzione migration been run?)`.

## Guest mode

The page is public (it is in `PUBLIC_PAGES`). Guests see every test and vaccine, without age labels. "I tuoi promemoria" invites them to sign up, and "Segna quando l’hai fatto" opens the shared "Serve un account" dialog. The actions return `LOGIN_REQUIRED` to guests, the calendar download sends them to `/accedi`, and the table gives the `anon` role no access.

## Content and sources

All texts are in `_lib/catalog.ts`, each with its official source and the date it was checked (2 December 2026):

- Screening: Istituto Superiore di Sanità, EpiCentro "Screening oncologici" (national ages: cervix 25–64, breast 50–69, bowel 50–69).
- Flu: the Ministry of Health circular for 2026–2027 (free from age 60), via EpiCentro.
- COVID-19: the Ministry of Health circular of 1 October 2026 (recommended from age 60, annual), as reported by Quotidiano Sanità.
- Pneumococcus, shingles, tetanus booster: EpiCentro's vaccine calendar pages (national vaccine plan 2023–2025, extended to the end of 2026).

**To update.** A new national vaccine calendar (2026–2030) is waiting for approval by the State-Regions Conference, expected in December 2026. The vaccines block says that some indications may change. When the new calendar is approved, check every vaccine item in `_lib/catalog.ts` (RSV for people aged 75 and over is expected to be added), update the texts, sources and `CHECKED_ON`, and remove the "in corso di aggiornamento" sentence in `_components/notes.tsx`. Changing an interval needs no migration.

## Rules followed

- Information only, not medical advice: no risk scores, no diagnosis, no product names or doses beyond what the national calendar says. Every card links to its source, and the page always says to ask the doctor.
- Ages and intervals are only shown and used for reminders; the page never tells someone they personally need a test.
- Women-only items are labelled, never filtered by sex: no new personal data is collected.
- Plain Italian, visible labels, 44px tap targets, status in words and icons (never color alone), focus moved to the right place after each action.

## Files

```
app/(app)/prevenzione/
├── page.tsx                     the page (server)
├── actions.ts                   save / delete a reminder (zod-validated)
├── calendario/[item]/route.ts   calendar file download
├── _lib/
│   ├── catalog.ts               screening tests and vaccines, with sources
│   ├── schedule.ts              next date and status
│   ├── ics.ts                   calendar file builder
│   ├── reminders.ts             database reads
│   ├── schema.ts                zod schemas and form state
│   └── format.ts                month names and dates in Italian
└── _components/
    ├── item-card.tsx            one test or vaccine
    ├── reminder-panel.tsx       reminder form inside each card (client)
    ├── reminder-details.tsx     reminder facts and calendar button
    ├── my-reminders.tsx         "I tuoi promemoria"
    ├── badges.tsx               labels and status badge
    └── notes.tsx                medical, regional and vaccine notes, source link
```
