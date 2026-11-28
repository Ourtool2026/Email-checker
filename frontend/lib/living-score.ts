import type { ChipTone } from "@/components/kit/chip"
import { rules, scoreLedger } from "@/lib/data/app"
import { cases } from "@/lib/data/core"
import {
  type ActionId,
  type Intervention,
  type ScoreEvent,
  type ScoreProfile,
  type SignalKind,
  homeNotes,
  interventions,
  monthName,
  scoreProfiles,
  signalSettings,
} from "@/lib/data/score"
import { logAudit, refresh } from "@/lib/store"

/* ------------------------------------------------------------- points */

const live = (id: string) => Number(rules.find((r) => r.id === id)?.live ?? 0)

const BASE: Record<ScoreEvent["kind"], string | null> = {
  start: "score_start",
  ontime: "score_ontime",
  late: "score_late",
  failed: "score_failed",
  rec_yes: "score_rec",
  rec_no: null,
  employer: "score_employer",
  dispute: "score_dispute",
}

/** Points an event is worth today, under the live rules (0 when it doesn't count). */
export function eventPoints(e: ScoreEvent) {
  const id = BASE[e.kind]
  const v = id ? live(id) : 0
  if (v < 0 && e.m >= live("penalty_fade")) return 0
  return v
}

export const counts = (e: ScoreEvent) => !e.removed && !e.frozen && !e.pending

/** The score as it stood `ago` months back (0 = now), within 0–100 (R0.11). */
export function scoreAt(p: ScoreProfile, ago = 0) {
  const cap = live("score_rec_cap")
  let total = 0
  let fromRecs = 0
  for (const e of [...p.events]
    .filter((e) => e.m >= ago && counts(e))
    .sort((a, b) => b.m - a.m)) {
    let v = eventPoints(e)
    if (e.kind === "rec_yes") {
      v = Math.min(v, Math.max(0, cap - fromRecs))
      fromRecs += v
    }
    total = Math.max(0, Math.min(100, total + v))
  }
  return total
}

export const scoreOf = (p: ScoreProfile) => scoreAt(p)

/** Monthly scores for the last 12 months, oldest first. */
export function historyOf(p: ScoreProfile) {
  return Array.from({ length: 12 }, (_, i) => {
    const ago = 11 - i
    return scoreAt(p, Math.min(ago, p.joined))
  })
}

/** What each kind of event adds up to, for the breakdown. */
export function breakdownOf(p: ScoreProfile) {
  const rows: { label: string; points: number; count: number }[] = []
  const add = (label: string, kinds: ScoreEvent["kind"][]) => {
    const list = p.events.filter((e) => kinds.includes(e.kind) && counts(e))
    if (!list.length) return
    let points = list.reduce((s, e) => s + eventPoints(e), 0)
    if (kinds.includes("rec_yes"))
      points = Math.min(points, live("score_rec_cap"))
    rows.push({ label, points, count: list.length })
  }
  add("Starting score", ["start"])
  add("Rent paid on time", ["ontime"])
  add("Recommendations", ["rec_yes", "rec_no"])
  add("Employer verified", ["employer"])
  add("Late rent", ["late"])
  add("Failed payments", ["failed"])
  add("Disputes lost", ["dispute"])
  return rows
}

/* -------------------------------------------------------------- bands */

export const BANDS: {
  id: string
  label: string
  min: number
  tone: ChipTone
}[] = [
  { id: "excellent", label: "Excellent", min: 80, tone: "success" },
  { id: "good", label: "Good", min: 60, tone: "primary" },
  { id: "fair", label: "Fair", min: 40, tone: "warning" },
  { id: "starting", label: "Starting", min: 25, tone: "neutral" },
  { id: "low", label: "Low", min: 0, tone: "danger" },
]

export const bandOf = (score: number) =>
  BANDS.find((b) => score >= b.min) ?? BANDS[BANDS.length - 1]

/* ------------------------------------------------------------ actions */

export type ActionDef = {
  id: ActionId
  label: string
  /** One line on what happens. */
  desc: string
  /** The signals it takes care of while active. */
  handles: SignalKind[]
  needsReason?: boolean
  /** Days it stays active (the hold and grace ask). */
  days?: number[]
  /** It messages someone (push and SMS). */
  sends?: string
}

export const ACTIONS: Record<ActionId, ActionDef> = {
  remind: {
    id: "remind",
    label: "Send rent reminder",
    desc: "Push and SMS with the due date, the amount and how to pay.",
    handles: ["rent", "edge", "falling"],
    sends: "the tenant",
  },
  grace: {
    id: "grace",
    label: "Give extra grace days",
    desc: "This month only. Rent paid within them counts as on time.",
    handles: ["rent"],
    days: [3, 5, 7],
    needsReason: true,
  },
  hold: {
    id: "hold",
    label: "Hold penalties",
    desc: "New penalties wait instead of counting. When the hold ends they count, unless removed after review.",
    handles: ["falling", "silent", "contested", "moveout", "rent"],
    days: [14, 30],
    needsReason: true,
  },
  ask_landlord: {
    id: "ask_landlord",
    label: "Ask landlord to confirm",
    desc: "Push and SMS to the landlord to confirm the waiting payment.",
    handles: ["silent", "cluster"],
    sends: "the landlord",
  },
  ask_rec: {
    id: "ask_rec",
    label: "Ask for a recommendation",
    desc: "Invites a past landlord to recommend them.",
    handles: ["thin"],
    sends: "a past landlord",
  },
  employer: {
    id: "employer",
    label: "Invite to verify employer",
    desc: "Shows the employer check in their app.",
    handles: ["thin"],
    sends: "the tenant",
  },
  review: {
    id: "review",
    label: "Review contested entry",
    desc: "Remove the entry, or keep it and tell the tenant why (R0.10).",
    handles: ["contested"],
  },
  freeze: {
    id: "freeze",
    label: "Freeze points in question",
    desc: "Points from the flagged recommendations stop counting until the review ends.",
    handles: ["integrity"],
    needsReason: true,
  },
  case: {
    id: "case",
    label: "Open a case",
    desc: "Trust & Safety follows it up in Cases.",
    handles: ["cluster", "exposure", "moveout", "integrity"],
    needsReason: true,
  },
  call: {
    id: "call",
    label: "Ask support to call",
    desc: "Support calls within a working day to help them get back on track.",
    handles: ["rent", "falling"],
  },
  watch: {
    id: "watch",
    label: "Add to watch list",
    desc: "Keeps them on the radar even when no signal fires.",
    handles: [],
  },
}

/** Suggested actions per signal, best first. */
const PLAYS: Record<SignalKind, ActionId[]> = {
  falling: ["remind", "call", "hold"],
  rent: ["remind", "grace", "call"],
  silent: ["ask_landlord", "hold"],
  contested: ["review", "hold"],
  edge: ["remind", "watch"],
  thin: ["ask_rec", "employer"],
  cluster: ["ask_landlord", "case"],
  exposure: ["watch", "case"],
  integrity: ["freeze", "case"],
  moveout: ["hold", "case"],
}

// Seeded actions still running take today's score as their starting point.
for (const iv of interventions)
  if (iv.baseline < 0) {
    const p = scoreProfiles.find((x) => x.uid === iv.uid)
    iv.baseline = p ? scoreAt(p) : 0
  }

export const activeFor = (uid: string) =>
  interventions.filter((i) => i.uid === uid && i.status === "Active")

/* ------------------------------------------------------------ signals */

export type Severity = "high" | "medium" | "low"
export type Signal = {
  kind: SignalKind
  severity: Severity
  title: string
  detail: string
  plays: ActionId[]
  /** An active HQ action already taking care of it. */
  handledBy?: Intervention
}

const setting = (id: SignalKind) => signalSettings.find((s) => s.id === id)!
const on = (id: SignalKind) => setting(id).on
const t = (id: SignalKind) => setting(id).t ?? 0

/** Score-only measures, used for signals and for grouping homes. */
export function metricsOf(p: ScoreProfile) {
  const score = scoreAt(p)
  const before = scoreAt(p, Math.min(3, p.joined))
  const bad = p.events.filter(
    (e) => (e.kind === "late" || e.kind === "failed") && e.m < 6 && counts(e)
  ).length
  const overdue = p.rentDue < 0 && -p.rentDue > (p.grace ?? 0)
  const onTime = p.events.filter((e) => e.kind === "ontime" && counts(e)).length
  const recs = p.events.filter((e) => e.kind === "rec_yes" && counts(e)).length
  const drop = before - score
  const slipping =
    drop >= t("falling") || bad >= t("rent") || overdue || p.failedNow > 0
  return { score, before, drop, bad, overdue, onTime, recs, slipping }
}

const severityRank: Record<Severity, number> = { high: 0, medium: 1, low: 2 }

export function signalsOf(p: ScoreProfile): Signal[] {
  const m = metricsOf(p)
  const out: Omit<Signal, "plays" | "handledBy">[] = []
  if (on("falling") && m.drop >= t("falling"))
    out.push({
      kind: "falling",
      severity: m.drop >= t("falling") * 2 ? "high" : "medium",
      title: "Score falling",
      detail: `${m.before} → ${m.score} since ${monthName(3)}`,
    })
  if (on("rent") && (m.bad >= t("rent") || m.overdue || p.failedNow > 0)) {
    const parts = [
      m.overdue && `Rent ${-p.rentDue} days overdue after grace`,
      p.failedNow > 0 &&
        `${p.failedNow} failed payment${p.failedNow > 1 ? "s" : ""} this month`,
      m.bad >= t("rent") &&
        `${m.bad} late or failed months since ${monthName(5)}`,
    ].filter(Boolean)
    out.push({
      kind: "rent",
      severity:
        m.overdue && m.bad >= t("rent")
          ? "high"
          : m.overdue || p.failedNow
            ? "medium"
            : "low",
      title: "Rent stress",
      detail: parts.join(" · "),
    })
  }
  if (on("silent") && p.awaitingConfirm >= t("silent"))
    out.push({
      kind: "silent",
      severity: p.awaitingConfirm >= t("silent") * 2 ? "high" : "medium",
      title: "Landlord not confirming",
      detail: `${p.landlord} hasn't confirmed a payment for ${p.awaitingConfirm} days. Until then it doesn't count (R0.13)`,
    })
  const contested = p.events.find((e) => e.contested && counts(e))
  if (on("contested") && contested)
    out.push({
      kind: "contested",
      severity: "high",
      title: "Contested entry",
      detail: `“${contested.note}”: ${contested.contested}`,
    })
  if (on("moveout") && p.notice && p.depositDispute)
    out.push({
      kind: "moveout",
      severity: "medium",
      title: "Moving out in a dispute",
      detail: `Notice served and the deposit return is disputed. Losing costs ${-live("score_dispute")} points`,
    })
  if (on("thin") && m.recs === 0 && m.onTime < t("thin") && p.joined >= 4)
    out.push({
      kind: "thin",
      severity: "low",
      title: "Thin network",
      detail: `No recommendations and ${m.onTime} month${m.onTime === 1 ? "" : "s"} confirmed in ${p.joined}. The score can't grow without them`,
    })
  if (on("cluster")) {
    const mates = scoreProfiles.filter(
      (o) => o.homeId === p.homeId && metricsOf(o).slipping
    )
    if (m.slipping && mates.length >= t("cluster"))
      out.push({
        kind: "cluster",
        severity: "medium",
        title: "Home under strain",
        detail: `${mates.length} people at ${p.homeId.startsWith("h") ? p.home : p.home.replace(/^Flat \w+, /, "")} are slipping at once${homeNotes[p.homeId] ? `. ${homeNotes[p.homeId]}` : ""}`,
      })
  }
  const inviter = p.referredBy
    ? scoreProfiles.find((o) => o.uid === p.referredBy)
    : null
  if (on("exposure") && inviter?.flag)
    out.push({
      kind: "exposure",
      severity: "medium",
      title: "Linked to a risky account",
      detail: `Invited by ${inviter.name}: ${inviter.flag.detail.toLowerCase()}`,
    })
  if (
    on("integrity") &&
    p.integrity &&
    p.events.some((e) => e.suspect && !e.frozen && !e.removed)
  )
    out.push({
      kind: "integrity",
      severity: "high",
      title: "Score may be inflated",
      detail: p.integrity.detail,
    })
  if (on("edge") && (m.slipping || m.drop > 0)) {
    const band = bandOf(m.score)
    const room = m.score - band.min
    if (band.min > 0 && room < t("edge"))
      out.push({
        kind: "edge",
        severity: "low",
        title: "Close to a lower band",
        detail: `${room} point${room === 1 ? "" : "s"} above ${bandOf(band.min - 1).label}`,
      })
  }
  const active = activeFor(p.uid)
  return out
    .map((s) => ({
      ...s,
      plays: PLAYS[s.kind].filter(
        (a) =>
          (a !== "employer" ||
            (p.kind === "job" &&
              !p.events.some((e) => e.kind === "employer"))) &&
          (a !== "watch" || !p.watch)
      ),
      handledBy: active.find((i) => ACTIONS[i.action].handles.includes(s.kind)),
    }))
    .sort((a, b) => severityRank[a.severity] - severityRank[b.severity])
}

/* --------------------------------------------------------------- risk */

export type RiskLevel = "high" | "medium" | "watch" | "none"

export const RISK: Record<RiskLevel, { label: string; tone: ChipTone }> = {
  high: { label: "High risk", tone: "danger" },
  medium: { label: "Medium risk", tone: "warning" },
  watch: { label: "Watch", tone: "neutral" },
  none: { label: "No risk", tone: "success" },
}

const WEIGHT: Record<Severity, number> = { high: 36, medium: 20, low: 6 }

export function riskOf(p: ScoreProfile, signals = signalsOf(p)) {
  const value = Math.min(
    100,
    Math.round(
      signals.reduce(
        (s, x) => s + WEIGHT[x.severity] * (x.handledBy ? 0.35 : 1),
        0
      )
    )
  )
  const level: RiskLevel =
    value >= 60
      ? "high"
      : value >= 24
        ? "medium"
        : value > 0 || p.watch
          ? "watch"
          : "none"
  return { value, level }
}

/** Everything a screen needs about one person. */
export function viewOf(p: ScoreProfile) {
  const signals = signalsOf(p)
  const metrics = metricsOf(p)
  return {
    p,
    ...metrics,
    band: bandOf(metrics.score),
    signals,
    risk: riskOf(p, signals),
    history: historyOf(p),
    change: metrics.score - scoreAt(p, Math.min(1, p.joined)),
  }
}
export type ScoreView = ReturnType<typeof viewOf>

export const allViews = () => scoreProfiles.map(viewOf)

/** Radar axes: how many people each driver touches now. */
export const DRIVERS: { id: string; label: string; kinds: SignalKind[] }[] = [
  { id: "rent", label: "Rent stress", kinds: ["rent"] },
  { id: "falling", label: "Falling scores", kinds: ["falling", "edge"] },
  { id: "silent", label: "Landlord silence", kinds: ["silent"] },
  { id: "thin", label: "Thin networks", kinds: ["thin"] },
  { id: "disputes", label: "Disputes", kinds: ["contested", "moveout"] },
  { id: "network", label: "Risky links", kinds: ["cluster", "exposure"] },
  { id: "integrity", label: "Inflated points", kinds: ["integrity"] },
]

/* ------------------------------------------------------ taking action */

let ivSeq = 900
let caseSeq = 1049

const untilLabel = (days: number) => {
  const d = new Date(2026, 10, 28 + days)
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
}

export function takeAction(
  p: ScoreProfile,
  action: ActionId,
  opts: {
    by: string
    note?: string
    days?: number
    decision?: "remove" | "keep"
  }
) {
  const def = ACTIONS[action]
  const note = opts.note?.trim() ?? ""
  const iv: Intervention = {
    id: `IV-${ivSeq++}`,
    uid: p.uid,
    action,
    by: opts.by,
    when: "Just now",
    note,
    status: "Active",
    baseline: scoreAt(p),
  }
  const days = opts.days ?? def.days?.[0]
  if (action === "hold") {
    p.hold = { days: days!, until: untilLabel(days!) }
    for (const e of p.events)
      if (e.m === 0 && eventPoints(e) < 0 && counts(e)) e.pending = true
    iv.until = p.hold.until
  }
  if (action === "grace") {
    p.grace = days
    iv.until = `${days} days`
  }
  if (action === "freeze")
    for (const e of p.events) if (e.suspect) e.frozen = true
  if (action === "review") {
    iv.status = "Done"
    for (const e of p.events)
      if (e.contested && counts(e)) {
        if (opts.decision === "remove") e.removed = true
        // the same entry in the Living Score ledger
        const ledger = scoreLedger.find(
          (l) => l.who === p.name && l.contested && !l.removed
        )
        if (ledger && opts.decision === "remove") ledger.removed = true
        if (ledger && opts.decision === "keep") ledger.contested = undefined
        e.contested = undefined
      }
  }
  if (action === "case") {
    const id = `CS-${caseSeq++}`
    cases.unshift({
      id,
      title: `${p.name}: Living Score at risk`,
      type: "Living Score",
      pri: "P2",
      status: "New",
      who: null,
      sla: 24,
      opened: "Just now",
      links: [p.uid],
      notes: note ? 1 : 0,
    })
    iv.caseId = id
  }
  if (action === "watch") p.watch = true
  if (
    ["remind", "ask_landlord", "ask_rec", "employer", "call"].includes(action)
  )
    iv.until = untilLabel(action === "call" ? 1 : 7)
  interventions.unshift(iv)
  logAudit(
    `Living Score: ${def.label.toLowerCase()}`,
    p.name,
    [
      action === "review" &&
        (opts.decision === "remove" ? "Entry removed" : "Entry kept"),
      days && def.days && `${days} days`,
      note,
    ]
      .filter(Boolean)
      .join(" · ") || def.desc
  )
  if (def.sends && typeof window !== "undefined")
    window.MS?.emit("score.notify", {
      to: def.sends,
      tenant: p.name,
      action,
    })
  refresh()
  return iv
}

/** End an active action: a hold lets waiting penalties count, a freeze lets points count again. */
export function endAction(iv: Intervention, by: string, done = false) {
  const p = scoreProfiles.find((x) => x.uid === iv.uid)
  iv.status = done ? "Done" : "Ended"
  if (p && iv.action === "hold") {
    p.hold = undefined
    for (const e of p.events) e.pending = false
  }
  if (p && iv.action === "freeze")
    for (const e of p.events) if (e.suspect) e.frozen = false
  if (p && iv.action === "grace") p.grace = undefined
  if (p && iv.action === "watch") p.watch = false
  logAudit(
    `Living Score: ${done ? "finished" : "ended"} ${ACTIONS[iv.action].label.toLowerCase()}`,
    p?.name ?? iv.uid,
    `By ${by}`
  )
  refresh()
}

/** Points the person has moved since the action (new actions) or its settled result. */
export function outcomeOf(iv: Intervention) {
  if (iv.outcome) return { label: iv.outcome, delta: null as number | null }
  const p = scoreProfiles.find((x) => x.uid === iv.uid)
  const delta = p ? scoreAt(p) - iv.baseline : 0
  return {
    label:
      delta > 0 ? "Improving" : delta < 0 ? "Still slipping" : "No change yet",
    delta,
  }
}

/** For each action: how often it was used and how often the person recovered within 30 days. */
export function whatWorks() {
  const rows = new Map<ActionId, { used: number; recovered: number }>()
  for (const iv of interventions) {
    if (!iv.outcome) continue
    const r = rows.get(iv.action) ?? { used: 0, recovered: 0 }
    r.used++
    if (iv.outcome === "Recovered") r.recovered++
    rows.set(iv.action, r)
  }
  return [...rows.entries()]
    .map(([action, r]) => ({ action, ...r, rate: r.recovered / r.used }))
    .sort((a, b) => b.rate - a.rate)
}

/* ------------------------------------------------- homes and landlords */

const homeName = (p: ScoreProfile) =>
  p.homeId.startsWith("h") ? p.home : p.home.replace(/^Flat \w+, /, "")

export type HomeRow = {
  homeId: string
  name: string
  kind: "Hostel" | "Building"
  landlord: string
  views: ScoreView[]
  atRisk: number
  slipping: number
  average: number
  change: number
  note?: string
}

/** Homes with their people, worst first. */
export function homesOf(views: ScoreView[]): HomeRow[] {
  const map = new Map<string, ScoreView[]>()
  for (const v of views)
    map.set(v.p.homeId, [...(map.get(v.p.homeId) ?? []), v])
  return [...map.entries()]
    .map(([homeId, list]) => ({
      homeId,
      name: homeName(list[0].p),
      kind: (homeId.startsWith("h") ? "Hostel" : "Building") as HomeRow["kind"],
      landlord: list[0].p.landlord,
      views: list,
      atRisk: list.filter(
        (v) => v.risk.level === "high" || v.risk.level === "medium"
      ).length,
      slipping: list.filter((v) => v.slipping).length,
      average: Math.round(list.reduce((s, v) => s + v.score, 0) / list.length),
      change: list.reduce((s, v) => s + v.change, 0),
      note: homeNotes[homeId],
    }))
    .sort(
      (a, b) =>
        b.atRisk - a.atRisk || b.slipping - a.slipping || a.average - b.average
    )
}

export type LandlordRow = {
  name: string
  views: ScoreView[]
  waiting: ScoreView[]
  oldest: number
  average: number
  atRisk: number
}

/** Landlords by how much their tenants' scores wait on them. */
export function landlordsOf(views: ScoreView[]): LandlordRow[] {
  const map = new Map<string, ScoreView[]>()
  for (const v of views)
    map.set(v.p.landlord, [...(map.get(v.p.landlord) ?? []), v])
  return [...map.entries()]
    .map(([name, list]) => {
      const waiting = list.filter((v) => v.p.awaitingConfirm > 0)
      return {
        name,
        views: list,
        waiting,
        oldest: Math.max(0, ...waiting.map((v) => v.p.awaitingConfirm)),
        average: Math.round(
          list.reduce((s, v) => s + v.score, 0) / list.length
        ),
        atRisk: list.filter(
          (v) => v.risk.level === "high" || v.risk.level === "medium"
        ).length,
      }
    })
    .sort((a, b) => b.oldest - a.oldest || b.atRisk - a.atRisk)
}

/** One case for a whole home (a hostel's payments failing, a landlord gone quiet). */
export function openHomeCase(home: HomeRow, by: string, note: string) {
  const id = `CS-${caseSeq++}`
  cases.unshift({
    id,
    title: `${home.name}: ${home.slipping} tenants' scores slipping`,
    type: "Living Score",
    pri: "P2",
    status: "New",
    who: null,
    sla: 24,
    opened: "Just now",
    links: home.views.map((v) => v.p.uid),
    notes: note ? 1 : 0,
  })
  for (const v of home.views.filter((x) => x.slipping))
    interventions.unshift({
      id: `IV-${ivSeq++}`,
      uid: v.p.uid,
      action: "case",
      by,
      when: "Just now",
      note,
      status: "Active",
      baseline: v.score,
      caseId: id,
    })
  logAudit("Living Score: opened a case for a home", home.name, note)
  refresh()
  return id
}
