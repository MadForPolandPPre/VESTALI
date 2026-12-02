# Design

A warm, calm wellness look for older users: beige canvas, botanical greens, large readable text, strong contrast, big tap targets, plain Italian words. Light mode only. The tokens live in `app/globals.css` (CSS variables plus the Tailwind theme). Use the Tailwind classes below and never hard-code colors: no pure white, no pure black, no blues.

## Palette

| Name | Value | CSS variable | Use |
| --- | --- | --- | --- |
| Warm Alabaster | `#FAF7F2` | `--bg-primary` | Page background, text on green buttons |
| Oatmeal Linen | `#EFECE6` | `--bg-secondary` | Cards, header, tab bar, modals |
| Sandstone Clay | `#DFD6C7` | `--border-subtle` | Dividers and card borders |
| Soft Sage | `#A3B899` | `--accent-soft` | Badges, pill tags, decorative icons and accents |
| Eucalyptus Leaf | `#6B8E78` | `--accent-primary` | Primary buttons, active navigation, focus ring |
| Eucalyptus hover | `#5A7A66` | `--accent-primary-hover` | Primary button hover |
| Deep Pine | `#2C3E35` | `--text-primary` | Headings, body text, dark icons |

Derived shades (same hues, contrast-checked):

| Name | Value | CSS variable | Why it exists |
| --- | --- | --- | --- |
| Deep Eucalyptus | `#44614F` | `--accent-strong` | Links, active tab text, selected chips. Eucalyptus Leaf is only 3.4:1 as small text. |
| Sage wash | `#DCE1D3` | `--accent-wash` | Hover and selected backgrounds, information panels (Soft Sage 35% on Alabaster) |
| Soft Sage hover | `#96AD8C` | `--accent-soft-hover` | Secondary button hover |
| Muted Pine | `#4E5D55` | `--text-muted` | Hints and secondary text |
| Sandstone Deep | `#8A7D6B` | `--border-strong` | Form field borders. Sandstone Clay is too faint to show where a field is (1.2:1). |
| Ochre / soft / strong | `#D9A752` / `#F5E9D3` / `#7A5418` | `--warning*` | Form errors and alerts |
| Terracotta Brick | `#A63A2B` | `--danger` | **Emergencies only** (112) |
| Lavender Mist | `#E6DDF2` | `--helpline` | **116 117 only** (non-urgent medical care), with Deep Pine text and a Deep Lilac `#7D6A9C` border |

## Tailwind classes

| Class | Color | Use |
| --- | --- | --- |
| `bg-background` | Warm Alabaster | Page; also form fields, unselected chips and items nested inside cards |
| `bg-card` | Oatmeal Linen | Cards, header, tab bar |
| `text-foreground` | Deep Pine | All text |
| `text-muted-foreground` | Muted Pine | Hints, secondary text |
| `bg-primary text-primary-foreground` | Eucalyptus Leaf + Alabaster | **Primary buttons only** (use `Button`) |
| `text-primary-strong`, `bg-primary-strong` | Deep Eucalyptus | Links, active tab text; selected chips, tabs and toggles with small text |
| `bg-primary-soft` | Sage wash | Hover, selected backgrounds, information panels |
| `bg-secondary`, `bg-secondary-soft` | Soft Sage | Secondary button, badges, pill tags (always with `text-secondary-strong` = Deep Pine) |
| `border-secondary` | Soft Sage | Decorative borders of information panels, map rings |
| `border-border` | Sandstone Clay | Card and divider borders |
| `border-input` | Sandstone Deep | Form fields, outline buttons, unselected chips |
| `bg-warning-soft text-warning-strong` | Ochre | Form errors and alerts (not red) |
| `bg-danger text-danger-foreground` | Terracotta Brick | **Emergencies only** |
| `bg-helpline text-helpline-foreground border-helpline-strong` | Lavender Mist | **116 117 button only** |
| `shadow-soft` | Deep Pine at 3-6% | Optional, for raised elements. Never use heavy or black shadows. |

Rules that keep it AA:

- Text on Eucalyptus Leaf must be bold and at least 1.0625rem (19px, WCAG "large text"). `Button` already does this. For anything smaller on green (chips, tabs, map pins), use `bg-primary-strong`.
- Text on Soft Sage is always Deep Pine (`text-secondary-strong`), never muted or faded with `opacity`.
- Links are `text-primary-strong` with a Soft Sage underline: `underline decoration-secondary decoration-2 underline-offset-4`.

Every pair above was checked: body text 9.6:1 to 10.6:1, muted text 4.8:1 or better, links 5.1:1 or better, field borders and focus ring 3:1 or better. The shadcn `destructive` color is mapped to `warning-strong`: red is reserved for emergencies.

## Type and spacing

- Titles: **Bitter 700** (all `h1`-`h6` automatically; elsewhere use `font-heading`). Body: **Open Sans 400**, bold for labels and buttons. Both are loaded with `next/font/google` in `app/layout.tsx` and self-hosted at build time.
- `1rem = 19px` (the root size is 118.75%, so it still follows the user's browser setting). Body text is `text-base`. Avoid `text-xs`; use `text-sm` only for short labels.
- Page titles: `PageHeader`. Card titles: the `title` prop of `Card`.
- Corners from 8px to 16px: `rounded-sm` 8, `rounded-md` 10, `rounded-lg` 12, `rounded-xl` 16. Generous spacing (`space-y-6`, `gap-6`, `p-6`).
- Decorative borders are Sandstone Clay; form fields use Sandstone Deep so they are easy to find.

## Accessibility rules

- Contrast WCAG AA. Never rely on color alone: add an icon, text or underline.
- Tap targets at least 44px high (`Button` and `Input` already are).
- Every form field has a visible `Label` above it. Hints and errors are linked with `aria-describedby`.
- Keep the visible keyboard focus (global `:focus-visible` style). Don't remove outlines.
- Plain Italian: short sentences, no jargon, buttons that say what they do ("Salva", "Crea account").

## Shared components

Import custom ones from `@/components/shared/...` and shadcn ones from `@/components/ui/...`.

**AppShell**: navigation for all logged-in pages. Already applied in `app/(app)/layout.tsx`; you don't need to use it yourself.

**Logo**: the Vestali mark (Vesta's flame on a hearth). Decorative, so always put the site name next to it. The browser tab icons use the same drawing: `app/icon.svg`, `app/favicon.ico` (16, 32, 48 px) and `app/apple-icon.png` (180 px, for phones).

```tsx
<Logo className="size-10" />
```

```tsx
<AppShell>{children}</AppShell>
```

**PageHeader**: the title at the top of every page, with optional description and actions.

```tsx
<PageHeader title="Storie" description="Esperienze raccontate da chi le ha vissute." />
```

**Card**: an Oatmeal Linen box with a Sandstone Clay border, for grouping content.

```tsx
<Card title="I tuoi dati">
  <p>Contenuto della card.</p>
</Card>
```

**EmptyState**: shown when there is nothing yet. Tell people what to do next.

```tsx
<EmptyState
  icon={BookOpen}
  title="Nessuna storia per ora"
  description="Scrivi la prima storia della tua città."
  action={<Button>Scrivi una storia</Button>}
/>
```

**Button** (shadcn): variants `default`, `secondary`, `outline`, `ghost`, `link`; sizes `default`, `sm`, `lg`.

```tsx
<Button size="lg">Salva</Button>
<Button variant="outline" asChild><Link href="/home">Torna alla home</Link></Button>
```

**Input** and **Label** (shadcn): always together.

```tsx
<Label htmlFor="city">Città</Label>
<Input id="city" className="mt-2" autoComplete="address-level2" />
```

**Switch**: on/off choice (native checkbox, shows "Sì"/"No").

```tsx
<Label htmlFor="reminders">Vuoi ricevere promemoria?</Label>
<Switch id="reminders" checked={on} onChange={(e) => setOn(e.target.checked)} />
```
