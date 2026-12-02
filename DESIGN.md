# Design

Designed for older users: large readable text, strong contrast, big tap targets, plain Italian words. Light mode only. The tokens live in `app/globals.css` (CSS variables plus the Tailwind theme). Use the Tailwind classes below and never hard-code colors.

## Tokens

| Token | Value | Tailwind | Use |
| --- | --- | --- | --- |
| Background | `#FBF6EE` | `bg-background` | Page background |
| Card | `#FFFFFF` | `bg-card` | Cards, header, inputs |
| Text | `#2B2520` | `text-foreground` | Body text |
| Muted text | `#5F554C` | `text-muted-foreground` | Hints, secondary text |
| Primary (terracotta) | `#B5482F` | `bg-primary`, `text-primary` | Main actions, links, active tab |
| Primary soft / strong | `#F7E6DF` / `#8F3722` | `bg-primary-soft`, `text-primary-strong` | Hover and selected backgrounds, text on them |
| Secondary (sage green) | `#4F7A5A` | `bg-secondary` | Secondary actions, "on" state |
| Secondary soft / strong | `#E5EFE7` / `#3D6247` | `bg-secondary-soft`, `text-secondary-strong` | Badges, confirmations |
| Warning (amber) | `#F2B544` | `bg-warning text-warning-foreground` | Always with dark text |
| Warning soft / strong | `#FCEFD3` / `#7A4F00` | `bg-warning-soft`, `text-warning-strong` | Form errors and alerts |
| Danger | `#B3261E` | `bg-danger text-danger-foreground` | **Emergencies only** |
| Border / Input / Ring | `#E4DACD` / `#857668` / `#B5482F` | `border-border`, `border-input` | Decorative borders / field borders / focus |

Every text and background pair above meets WCAG AA (4.5:1 or better). Form errors use the warning style, not red: red is reserved for emergencies. (The shadcn `destructive` color is mapped to `warning-strong` for the same reason.)

## Type and spacing

- Font: Atkinson Hyperlegible (self-hosted through `@fontsource`), system sans-serif fallback.
- `1rem = 18px` (the root size is 112.5%, so it still follows the user's browser setting). Body text is `text-base`. Avoid `text-xs`; use `text-sm` only for short labels.
- Page titles: `PageHeader`. Card titles: the `title` prop of `Card`.
- Rounded corners (`rounded-lg`, `rounded-xl`) and generous spacing (`space-y-6`, `gap-6`, `p-6`).

## Accessibility rules

- Contrast WCAG AA. Never rely on color alone: add an icon, text or underline.
- Tap targets at least 44px high (`Button` and `Input` already are).
- Every form field has a visible `Label` above it. Hints and errors are linked with `aria-describedby`.
- Keep the visible keyboard focus (global `:focus-visible` style). Don't remove outlines.
- Plain Italian: short sentences, no jargon, buttons that say what they do ("Salva", "Crea account").

## Shared components

Import custom ones from `@/components/shared/...` and shadcn ones from `@/components/ui/...`.

**AppShell**: navigation for all logged-in pages. Already applied in `app/(app)/layout.tsx`; you don't need to use it yourself.

```tsx
<AppShell>{children}</AppShell>
```

**PageHeader**: the title at the top of every page, with optional description and actions.

```tsx
<PageHeader title="Storie" description="Esperienze raccontate da chi le ha vissute." />
```

**Card**: a white box for grouping content.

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
