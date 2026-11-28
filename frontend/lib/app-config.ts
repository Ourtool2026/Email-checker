import {
  CHANNELS,
  appConfig,
  appSettings,
  features,
  notifyEvents,
  rules,
  type AppSettings,
  type RuleParam,
} from "@/lib/data/app"
import { logAudit, refresh } from "@/lib/store"

/*
 * The config the MyStay ID app reads: rule values, feature switches, app
 * settings and notification channels. Pages edit drafts; publishing copies
 * them to live, bumps the version, writes the audit log and tells the app.
 * With a backend this is what GET /v1/app/config would return.
 */

export type Change = { area: string; label: string; from: string; to: string }

export const formatRule = (r: RuleParam, value: number | boolean) => {
  if (r.kind === "toggle") return value ? "On" : "Off"
  if (r.unit === "৳") return `৳${Number(value).toLocaleString("en-IN")}`
  return `${value}${r.unit === "%" ? "%" : r.unit ? ` ${r.unit}` : ""}`
}

const SETTING_LABEL: Record<keyof AppSettings, string> = {
  maintenance: "Maintenance mode",
  maintenanceText: "Maintenance message",
  minVersion: "Oldest app version allowed",
  latestVersion: "Latest app version",
  defaultLanguage: "Default language",
  defaultTheme: "Default theme",
}

const show = (v: unknown) =>
  typeof v === "boolean" ? (v ? "On" : "Off") : String(v)

/** Every unpublished change, in plain words. */
export function pendingChanges(): Change[] {
  const out: Change[] = []
  for (const r of rules)
    if (r.draft !== r.live)
      out.push({
        area: "Rules",
        label: r.label,
        from: formatRule(r, r.live),
        to: formatRule(r, r.draft),
      })
  for (const f of features) {
    if (f.draft !== f.live)
      out.push({
        area: "Features",
        label: f.label,
        from: show(f.live),
        to: show(f.draft),
      })
    if (f.draftRollout !== f.rollout)
      out.push({
        area: "Features",
        label: `${f.label} rollout`,
        from: `${f.rollout}%`,
        to: `${f.draftRollout}%`,
      })
  }
  for (const key of Object.keys(appSettings.draft) as (keyof AppSettings)[])
    if (appSettings.draft[key] !== appSettings.live[key])
      out.push({
        area: "App",
        label: SETTING_LABEL[key],
        from: show(appSettings.live[key]),
        to: show(appSettings.draft[key]),
      })
  for (const e of notifyEvents)
    for (const c of CHANNELS)
      if (e.draft[c] !== e.live[c])
        out.push({
          area: "Notifications",
          label: `${e.label} · ${c === "sms" ? "SMS" : c[0].toUpperCase() + c.slice(1)}`,
          from: show(e.live[c]),
          to: show(e.draft[c]),
        })
  return out
}

/** The live config as the app receives it. */
export function liveConfig() {
  return {
    version: appConfig.version,
    rules: Object.fromEntries(rules.map((r) => [r.id, r.live])),
    features: Object.fromEntries(
      features.map((f) => [
        f.id,
        { on: f.live, rollout: f.rollout, roles: f.roles },
      ])
    ),
    app: appSettings.live,
    notifications: Object.fromEntries(notifyEvents.map((e) => [e.id, e.live])),
  }
}

export function publishAppConfig(by: string, note = "") {
  const changes = pendingChanges()
  if (!changes.length) return null
  for (const r of rules) r.live = r.draft
  for (const f of features) {
    f.live = f.draft
    f.rollout = f.draftRollout
  }
  appSettings.live = { ...appSettings.draft }
  for (const e of notifyEvents) e.live = { ...e.draft }
  appConfig.version += 1
  appConfig.publishedAt = "Just now"
  appConfig.publishedBy = by
  appConfig.history.unshift({
    version: appConfig.version,
    when: "Just now",
    by,
    changes: changes.map((c) => `${c.label}: ${c.from} → ${c.to}`),
  })
  logAudit(
    `Published app config v${appConfig.version}`,
    "MyStay ID app",
    note || `${changes.length} change${changes.length === 1 ? "" : "s"}`
  )
  // Tell an open MyStay ID app prototype (test lab bus); a backend would serve /v1/app/config.
  if (typeof window !== "undefined") window.MS?.emit("app.config", liveConfig())
  refresh()
  return appConfig.version
}

export function discardAppDrafts() {
  for (const r of rules) r.draft = r.live
  for (const f of features) {
    f.draft = f.live
    f.draftRollout = f.rollout
  }
  appSettings.draft = { ...appSettings.live }
  for (const e of notifyEvents) e.draft = { ...e.live }
  refresh()
}
