# MyStay ID HQ frontend: build rules

Internal admin dashboard, frontend only (sample data in `lib/data/`). Built like Tirik Send
(`Ourtool2026/Tirik-send-test`, `client/`), with MyStay ID's palette. Overview: `README.md`.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · shadcn/ui new-york (Radix) animated with
Animate UI (`@animate-ui/react` on Motion) · lucide-react · recharts · sonner · next-themes · cmdk ·
fonts via `@fontsource-variable/*` (Inter, Rubik, Geist Mono).

## Layers

- `components/ui/`: shadcn/ui primitives, identical to Tirik Send's (lint-ignored). Never hand-edit
  one to restyle a screen. Add with `npx shadcn@latest add <name>` then
  `npx @animate-ui/cli@latest animate <name>`; motion on custom markup follows
  `.claude/skills/animate-ui` (tokens, recipes, reduced motion).
- `components/kit/`, `components/page/`: the Tirik kit and page blocks.
- `components/hq/`: the HQ component API every page imports (`Card` = kit `Panel`+`PanelBody`,
  `Badge` = kit `Chip`, `Dialog`, `Sheet`, `DropdownMenu`, `Tooltip`, `Tabs`, `Switch`, `Select`,
  `Progress`, `Table*`, `toast` = Sonner). Change the look here or in `ui/`, not per page.
- `components/shell/`: `hq-app.tsx` (SidebarProvider, header, drawers, dialogs, shortcuts, theme),
  `app-sidebar.tsx`, `site-header.tsx`, `command-menu.tsx`, `customize-sheet.tsx`, `nav.ts`
  (groups, badge counts), `page-registry.ts` (route id → page).
- Routing: `app/(hq)/[page]/page.tsx` serves every id in `lib/routes.ts`; pages get
  `{ nav, q, setQ, range, setRange }` (see `components/shell/hq-context.ts`). Navigate with
  `nav.go(id)`; open drawers with `nav.user(id)` / `nav.hostel(id)`. Navigation must stay
  client-side: a full reload resets the sample data.
- Data: `lib/data/*.ts` are mutable arrays; change them, then call `refresh()` (`lib/store.ts`).
  Log admin actions with `logAudit(action, target, reason)`.

## Access (departments, roles, View as)

- Model: `lib/access.ts` (types, `accessFor`, `explainPage`, `canViewAs`); data: `lib/data/access.ts`
  (departments and the pages they own, base and custom roles with named rights, admins, groups,
  overrides with end dates). Plan: the "HQ admin access plan" doc.
- `components/shell/access-context.tsx`: `useAccess()` (the signed-in admin, the person previewed,
  `levelFor(page)`, `can(right)`), `PageLevel` (wraps each page and the user/hostel drawers) and
  `useActionGate`. The sidebar, ⌘K and the Create menu hide pages at None; `HQPage` shows `NoAccess`.
- Page actions must go through `hq/Button`, `hq/Switch` or `hq/gate`'s `ActionButton`: they lock
  on View pages, lock when a named right is missing, and only show a notice during View as (a
  preview never changes data). Pass `right="…"` when the label doesn't say which right it needs;
  read-only labels (Export, Copy, Open, View…) stay usable (`SAFE` in access-context).
- The browser only shapes the screen; a backend must enforce the same rules on every route.

## User app (the MyStay ID tenant and landlord app)

- Sidebar group **User app**: `app` (overview of the 14 journeys and HQ work), `app-rules` (every
  numbered rule from the app spec with a value: fees, limits, timers, Living Score points),
  `app-features` (feature switches per role with rollout %, kill switches, maintenance, versions,
  defaults), `app-homes` (units, ownership proofs, QR stickers), `app-tenancies` (requests and
  visits, agreements and the template, rent and deposits, recommendations), `app-score` (score
  events, ID lookups, points), `app-notifications` (event × push/SMS/email).
- Data: `lib/data/app.ts`. Config values keep `live` and `draft`; pages edit drafts and
  `PublishBar` (`components/app/publish-bar.tsx`) publishes through `lib/app-config.ts`
  (`pendingChanges`, `publishAppConfig`, `discardAppDrafts`, `liveConfig`): version + 1, history,
  Audit log, and `app.config` on the test-lab bus. A backend would serve `liveConfig()` as
  `GET /v1/app/config`. Publishing needs the App control right.
- Staff actions on user records (unpublish, approve proofs, correct a payment, remove a score entry
  or a recommendation) take a reason and write the Audit log; flat changes also emit `flat.status`.

## Living Score directory and radar

- Pages `score-radar` (risk queue, network, integrity, actions taken, signal rules) and
  `score-directory` (everyone scored, bands, trends, export). Both mount `ScoreLayer`
  (`components/score/score-sheet.tsx`: the profile side panel with signals, network graph, history,
  actions, plus the action dialog); open it with `openScore(uid)` / `openAction(uid, action)`
  (`components/score/ui.ts`), also from the user drawer's Living Score tag.
- Data: `lib/data/score.ts` (one profile per verified tenant: confirmed events, landlord, home,
  who invited them, integrity flags; HQ actions in `interventions`; `signalSettings`). Logic:
  `lib/living-score.ts`. Points are never stored: `scoreAt` reads the live values in Rules & limits,
  so publishing a points change moves every score. Penalties held, removed or frozen don't count.
- Signals (`signalsOf`) set a risk level (`riskOf`) and suggest actions (`ACTIONS`); an active action
  that `handles` a signal marks it "In hand" and lowers the risk. `takeAction` / `endAction` change
  the profile, write `interventions` and the Audit log, and open Cases where asked.
- Actions need the "Act on Living Scores" right (`score_actions`); use `ActionButton`, `RowMenu` or
  `useGuard` so locks and View as apply.

## Brand

- The logo is the supplied artwork in `public/brand/` (from the "MyStay ID logo" files): `logo.svg`
  (chevron mark in `--brand-blue` + wordmark in ink) on light grounds, `logo-white.svg` on dark
  ones, `mark*.svg` for the mark alone, `app-icon.svg` / `apple-icon.png` (white mark on the blue
  tile) for the favicon.
- Draw it only with `components/shell/brand-mark.tsx`: `BrandLogo` / `BrandSymbol` (`ground`
  "auto" follows dark mode, "sidebar" the sidebar theme, or "light" / "dark"), `BrandTile` (app
  icon), `BrandMark` (white mark mask). Never redraw, stretch or recolour it.

## Rules

- **Tokens only.** No hex colours in components; semantic classes (`bg-card`, `bg-surface`,
  `text-muted-foreground`, `bg-success/10 text-success`, `shadow-card`, `shadow-float`) and
  `var(--chart-N)` for data. The palette is MyStay ID's (`app/globals.css`).
- **Two elevations**: surfaces `shadow-card`; menus, popovers, dialogs, toasts `shadow-float`.
- **Modals and side panels appear in place** (`NO_POP` in `ui/dialog.tsx`, `ui/sheet.tsx`); menus,
  popovers and tooltips keep their spring motion. Reduced motion is respected.
- **One primary action per screen**, top right. Secondary actions outline or in a `⋯` menu.
- **Every icon-only button has a Tooltip** and an `aria-label`. Lucide icons only, no emoji.
- **Numbers use `tabular-nums`.** Page titles Rubik 26px/600; body 14px; table cells 13.5px;
  meta 12.5px; nothing under 11px.
- **Desktop first, phones supported**: check every screen at 390px and in dark mode.
- Run `npm run typecheck`, `npm run lint` and `npm run build` before committing.
