# MyStay ID HQ (frontend)

The internal admin dashboard for MyStay ID and MyStay for Business. It is built
the same way as Tirik Send (same stack, components and motion rules) and keeps
MyStay ID's own palette.

This is the **frontend only**. Every person, hostel and number comes from sample
data in `lib/data/`, held in memory in the browser; a reload resets it.

## Run it

```bash
cd frontend
npm install
npm run dev        # http://localhost:3000
```

`npm run build` · `npm start` · `npm run lint` · `npm run typecheck` · `npm run format`

## Stack

| Area | What HQ uses |
| --- | --- |
| Framework | Next.js 16 (App Router) · React 19 · TypeScript 5 |
| Styling | Tailwind CSS v4 with CSS variables (design tokens) |
| Components | shadcn/ui (new-york) on Radix, animated with Animate UI (`@animate-ui/react` on Motion) |
| Icons | Lucide (`lucide-react`), 1.75 px stroke |
| Charts | Recharts (through the shadcn chart wrapper) |
| Toasts | Sonner |
| Dark mode | next-themes (light, dark, system) |
| Search | cmdk (⌘K) |
| Fonts | Inter (interface), Rubik (page titles and the wordmark), Geist Mono, self-hosted via `@fontsource-variable` |

## Colour

MyStay ID's palette, defined once in `app/globals.css` (light on `:root`, dark on
`.dark`). Components only use the semantic classes (`bg-card`, `bg-surface`,
`text-muted-foreground`, `bg-success/10 text-success`, `shadow-card`…), so the
Customize panel can change them live.

| Role | Light | Dark | Token |
| --- | --- | --- | --- |
| Primary action | `#2F7BF6` | `#60A5FA` | `--primary` |
| Page background | `#F4F5F7` | `#0B0D12` | `--background` |
| Card / panel | `#FFFFFF` | `#14171E` | `--card` |
| Panel shell | `#EEF0F3` | `#10131A` | `--surface` |
| Text / secondary text | `#111827` / `#6B7280` | `#F3F4F6` / `#9CA3AF` | `--foreground` / `--muted-foreground` |
| Border | `#E7E8EC` | `#262A34` | `--border` |
| Success · Warning · Danger | `#15803D` · `#B45309` · `#DC2626` | `#4ADE80` · `#FBBF24` · `#F87171` | `--success` `--warning` `--destructive` |
| Violet · Teal · Pink · Orange · Indigo | `#7C3AED` · `#0F766E` · `#DB2777` · `#EA580C` · `#4F46E5` | `#A78BFA` · `#2DD4BF` · `#F472B6` · `#FB923C` · `#818CF8` | `--violet` … `--indigo` |
| Charts 1–5 | `#3B82F6` `#22C55E` `#8B5CF6` `#F59E0B` `#BFDBFE` | `#60A5FA` `#4ADE80` `#A78BFA` `#FBBF24` `#1E3A8A` | `--chart-1` … `--chart-5` |

Logo: the supplied MyStay ID artwork in `public/brand/` (`logo.svg` blue and ink for light grounds,
`logo-white.svg` for dark ones, `mark*.svg` for the chevron alone, `app-icon.svg` and
`apple-icon.png` for the browser). Its blue is `--brand-blue #2B6BFF`.
Customize also offers accent colours (violet, emerald, rose, orange, slate) and
five sidebar themes (light, graphite, ocean blue, teal, midnight).

## Pages

Each page has its own route, for example `/verify`, `/users`, `/cases`. `/` opens
the start page chosen under **Customize → Start page**; old links such as
`/#verify` redirect to `/verify`.

| Group | Routes |
| --- | --- |
| Overview | `/command`, `/analytics`, `/org`, `/calendar`, `/announcements` |
| Teams | `/work`, `/marketing`, `/finance`, `/technical` |
| People | `/users`, `/verify`, `/stays` |
| Places | `/hostels`, `/landlords`, `/listings`, `/map` |
| Trust & safety | `/cases`, `/reports`, `/alerts`, `/rules`, `/law`, `/approvals`, `/privacy`, `/audit` |
| Growth & business | `/levels`, `/campaigns`, `/templates`, `/partners`, `/plans` |
| User app | `/app`, `/app-rules`, `/app-features`, `/app-homes`, `/app-tenancies`, `/app-score`, `/score-radar`, `/score-directory`, `/app-notifications` |
| Platform | `/appcontrol`, `/automations`, `/reportbuilder`, `/experiments`, `/integrations`, `/status`, `/content`, `/support`, `/team`, `/settings` |

## Where things live

```
app/layout.tsx              fonts, ThemeProvider, sidebar/accent paint script
app/globals.css             tokens (MyStay palette), sidebar themes, accents, phone rules
app/(hq)/                   HQ shell layout, "/" redirect, one static route per page
components/ui/              shadcn/ui primitives, animated with Animate UI (same source as Tirik Send)
components/kit/             Tirik kit: Panel, Tile, Chip, MetricCard, Toolbar, BulkBar, useConfirm…
components/page/            Tirik page blocks: PageHeader, PageBody, EmptyState, IconTile…
components/hq/              HQ's component API (Card, Badge, Dialog, Sheet, Tabs, Select, toast…)
                            as thin adapters over ui/ and kit/
components/shell/           AppSidebar, SiteHeader, CommandMenu (⌘K), CustomizeSheet, NotificationsPanel
components/pages/           one component per HQ page
components/drawers/ teams/ org/ shared/ charts.tsx
lib/data/                   sample data; lib/store.ts refresh() re-renders after a change
lib/access.ts               who can open which page and do what (departments, roles, rights, View as)
lib/lab.ts                  optional cross-tab "test lab" bus shared with the MyStay ID app prototype
```

## Controlling the user app

The **User app** section runs the MyStay ID tenant and landlord app: its rules and limits (each
with its rule number), feature switches and rollouts, maintenance and versions, notification
channels, and the work only staff can do (ownership proofs, QR stickers, reported listings,
payment corrections, score entries, recommendations). Rule, feature and notification changes are
drafts until **Review and publish**, which versions them and records who published what.

## Living Score radar and directory

**Score directory** lists every verified tenant's Living Score with its band, this month's change
and 12-month trend. **Score radar** finds the people whose score is at risk and why: rent stress,
a falling score, a landlord who hasn't confirmed a payment, a thin network, a home where several
people slip at once, an invitation from a suspended account, contested entries, or points that may
be inflated. Each signal suggests what to do (reminder, extra grace days, hold penalties, ask the
landlord, review an entry, freeze points, open a case, watch list), and every action is recorded
with its result, so the radar also shows which actions work.

## Admin access and View as

Admin team → **People** lists everyone with their departments, role and how many pages they reach;
**Departments** and **Roles & rights** show the structure. **View as** (on a person's row, or ⌘K
"View as …") shows HQ exactly as that person sees it: their sidebar, No access on pages they can't
open, locked buttons with the reason, and a "Why can … see this?" panel. It is a preview: nothing
changes while viewing, and starting and ending it is written to the Audit log.

## Keyboard

`⌘K` or `/` search · `⌘B` collapse the sidebar · `G` then `U`/`C`/`H`/`A`/`D` jump ·
`N` notifications · `?` all shortcuts.

## Adding UI

The shadcn and Animate UI registries can't be reached from every environment, so
`components/ui/` is copied from Tirik Send. To add a primitive:

```bash
npx shadcn@latest add <component>
npx @animate-ui/cli@latest animate <component>
```

Build screens from `components/hq`, `components/kit` and `components/page`, use
token colours only, keep one primary action per screen, and check the page in
dark mode and at phone width. Build rules: `frontend/CLAUDE.md`.

## Connecting a backend later

Pages read and change the arrays in `lib/data/` directly, then call `refresh()`.
To move to a real API, swap those reads for fetches and the in-place edits for
API calls, and give the records real TypeScript types (they're loosely typed
today: `tsconfig` has `strict: false`).
