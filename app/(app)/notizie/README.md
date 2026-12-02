# Notizie Salute

Health news, everyday tips and in-depth articles, chosen for the person's health topics.

## What the page shows

- **Ultime notizie**: live headlines from public RSS feeds (`_lib/feeds.ts`), filtered by the person's topics and sorted newest first. Each card links to the original article.
- **Consigli per ogni giorno**: short practical tips, each linked to the public health page it comes from.
- **Approfondimenti**: plain-language summaries of pages from ISSalute (Istituto Superiore di Sanità) and the WHO, each with its own page (`/notizie/approfondimenti/<slug>`) and a link to the full source.
- **Da leggere dopo** (`/notizie/salvati`): items the person saved.
- Items already opened or marked as read are dimmed and labelled "Letto". A link on the page hides them.

Only real articles with real links are shown: news comes from the feeds, and tips and articles are our own short summaries of real pages (checked on 1 December 2026). Nothing is invented.

## How topics work

`_lib/topics.ts` holds the fixed list of 13 topics, with Italian and English keywords. People can also have free-text topics (for example "colesterolo"), which are matched by word. `_lib/matching.ts` does the matching.

**Where a person's topics come from is decided in one place only: `getUserTopics()` in `_lib/user-topics.ts`.** It returns `{ codes: TopicCode[]; freeText: string[] }`. When the real source exists (a profile field, another section's health-history table, a form), change that one function. Nothing else depends on where the data comes from.

### Temporary demo personas

Until real health data exists, `_demo/` provides invented personas and a selector at the top of the page. The chosen persona is kept in a cookie and nothing is written to the database. To remove them:

1. Delete the `_demo/` folder.
2. In `_lib/user-topics.ts`, delete the import and the two lines marked `TEMPORARY DEMO`.
3. In `page.tsx`, delete the import and the `<DemoPersonaPicker />` line marked `TEMPORARY DEMO`.

Without topics, the page shows the latest news unfiltered, plus tips about movement and nutrition.

## Data

Migration `supabase/migrations/20261201230000_notizie.sql`:

| Table | Content | Row Level Security |
| --- | --- | --- |
| `news_curated` | Tips and articles (seeded: 22 articles, 41 tips) | Logged-in users can read. No one can write from the app. |
| `news_saved` | Saved items, with a snapshot of title and link | Each user can read, add and remove only their own rows. |
| `news_read` | Items marked as read | Each user can read, add and remove only their own rows. |

To add or fix curated content, write a new migration (`insert` / `update ... where slug = ...`) and update `checked_on`.

## Sources

Live feeds (checked on 1 December 2026):

- ANSA, Salute e Benessere (Italian)
- NIH news releases (English)
- EMA news (English)
- WHO news (English)

The Ministero della Salute feeds stopped working after its site redesign, and ISS has no RSS feed, so their pages are used in the curated content instead. To add a feed, append it to `FEEDS` in `_lib/feeds.ts`.

Feeds are cached for 30 minutes. If a feed fails, the others are still shown; if all fail, tips and articles are still shown.

## Translation (optional)

Set `DEEPL_API_KEY` in `.env.local` (a free DeepL key works). English headlines and summaries are then translated into Italian and labelled "Tradotta automaticamente". Without a key, English news is shown in English with a clear label and `lang="en"` for screen readers.

## Files

```
notizie/
  page.tsx                       main page
  actions.ts                     server actions: save / mark as read (validated with zod)
  loading.tsx
  salvati/page.tsx               "Da leggere dopo"
  approfondimenti/[slug]/        article page
  _components/                   cards, filter chips, news list, medical note
  _lib/                          topics, matching, RSS reader, feeds, translation, data access
  _demo/                         TEMPORARY demo personas
```

## Rules this section follows

- Not a medical tool: tips are general lifestyle advice from public health sources, with no medication advice. Every page shows a note to talk to a doctor or pharmacist.
- Only shared components and design tokens. Large text and tap targets of at least 44 px. Read state is shown with text and an icon, never with colour alone.
- New tables have RLS and policies in the same migration.
