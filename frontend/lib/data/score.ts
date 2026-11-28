import { getHostel, users } from "@/lib/data/core"

/*
 * Living Score directory and radar: one profile per verified tenant, built
 * from confirmed events (R0.13). Points are not stored: they come from the
 * live values in Rules & limits (lib/living-score.ts), so publishing a rule
 * change moves every score. A score rests on other people: the landlord who
 * confirms rent, landlords who recommend, housemates, whoever invited them.
 */

export type EventKind =
  | "start"
  | "ontime"
  | "late"
  | "failed"
  | "rec_yes"
  | "rec_no"
  | "employer"
  | "dispute"

export type ScoreEvent = {
  id: string
  /** Months ago; 0 is this month (Nov 2026). */
  m: number
  kind: EventKind
  note: string
  /** Who confirmed or caused it: "App", a landlord, staff. */
  by: string
  /** Taken out by HQ after review (R0.10). */
  removed?: boolean
  /** Points stop counting while an integrity review runs. */
  frozen?: boolean
  /** Recorded during a penalty hold; counts when the hold ends. */
  pending?: boolean
  /** The tenant disputes this entry. */
  contested?: string
  /** Part of an integrity flag (burst or no tenancy). */
  suspect?: boolean
}

export type Archetype =
  | "steady"
  | "rising"
  | "slipping"
  | "shock"
  | "thin"
  | "silent"
  | "contested"
  | "inflated"

export type ScoreProfile = {
  uid: string
  name: string
  photo?: string
  lid: string
  kind: "student" | "job"
  area: string
  home: string
  homeId: string
  landlord: string
  /** Months since they were verified. */
  joined: number
  events: ScoreEvent[]
  /** Days until rent is due; negative = days overdue after grace. */
  rentDue: number
  /** Failed in-app payment attempts this month. */
  failedNow: number
  /** Days the latest payment has waited for the landlord to confirm. */
  awaitingConfirm: number
  notice: boolean
  depositDispute: boolean
  referredBy?: string
  /** Account suspended, or named in an open case. */
  flag?: { kind: "suspended" | "case"; detail: string }
  integrity?: { kind: "burst" | "no_tenancy"; from: string; detail: string }
  /** Extra grace days HQ gave for this month. */
  grace?: number
  watch?: boolean
  hold?: { days: number; until: string }
  archetype: Archetype
}

const MON = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

/** "Nov", "Oct" … for months ago (adds the year before 2026). */
export const monthName = (m: number) => {
  const i = 10 - m
  const year = 2026 + Math.floor(i / 12)
  const name = MON[((i % 12) + 12) % 12]
  return year === 2026 ? name : `${name} ${year}`
}

let seed = 515023
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
const pick = <T>(list: T[]) => list[Math.floor(rnd() * list.length)]
const between = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1))

/** Flats and houses (landlords rent them directly); hostel residents use the hostel. */
export const BUILDINGS: [string, string, string][] = [
  ["b1", "Kamrul Villa", "Kamrul Hasan"],
  ["b2", "House 14, Block C", "Abdul Karim"],
  ["b3", "Avenue 3, House 88", "Rokeya Begum"],
  ["b4", "Sector 7 Tower", "Motaleb Hossain"],
  ["b5", "Green Lodge", "Kamal Uddin"],
  ["b6", "Lake View Flats", "Hasina Akter"],
  ["b7", "Rose Garden", "Jahangir Alam"],
  ["b8", "Nurjahan Mansion", "Nurjahan Begum"],
]

const PAST_LANDLORDS = [
  "Kamrul Hasan",
  "Abdul Karim",
  "Rokeya Begum",
  "Motaleb Hossain",
  "Kamal Uddin",
  "Hasina Akter",
  "Jahangir Alam",
  "Nurjahan Begum",
]

/** Named people whose story is already in HQ (rent records, ledger, cases). */
const NAMED: Record<
  string,
  { arch: Archetype; home?: string; joined?: number } & Partial<ScoreProfile>
> = {
  "Nusrat Jahan": { arch: "steady", home: "b1", joined: 20 },
  "Imran Kabir": { arch: "slipping", home: "b3", joined: 14 },
  "Tamim Rahman": { arch: "shock", home: "b3", joined: 16 },
  "Sumaiya Rahman": { arch: "rising", home: "b1", joined: 12 },
  "Asif Iqbal": { arch: "contested", home: "b4", joined: 11 },
  "Farhana Islam": { arch: "silent", home: "b2", joined: 9 },
  "Rafsan Haque": { arch: "silent", home: "b2", joined: 7 },
  "Fahim Chowdhury": { arch: "steady", home: "b2", joined: 18 },
  "Rakib Hossain": { arch: "slipping", joined: 10 },
  "Afsana Mim": { arch: "slipping", joined: 8 },
}

let eventSeq = 1000
const ev = (
  m: number,
  kind: EventKind,
  note: string,
  by: string,
  extra: Partial<ScoreEvent> = {}
): ScoreEvent => ({ id: `E${eventSeq++}`, m, kind, note, by, ...extra })

function buildEvents(
  arch: Archetype,
  joined: number,
  landlord: string,
  job: boolean
): ScoreEvent[] {
  const out: ScoreEvent[] = [ev(joined, "start", "Verified", "App")]
  for (let m = joined - 1; m >= 0; m--) {
    const r = rnd()
    const rent = (kind: EventKind) =>
      out.push(
        ev(
          m,
          kind,
          kind === "ontime"
            ? `Rent paid on time · ${monthName(m)}`
            : kind === "late"
              ? `Late rent · ${monthName(m)}`
              : `Failed in-app payment · ${monthName(m)}`,
          kind === "failed" ? "App" : landlord
        )
      )
    if (arch === "steady") rent(r < 0.94 ? "ontime" : "late")
    else if (arch === "rising")
      rent(m > joined / 2 ? (r < 0.6 ? "ontime" : "late") : "ontime")
    else if (arch === "slipping")
      rent(
        m >= 3
          ? r < 0.92
            ? "ontime"
            : "late"
          : r < 0.3
            ? "ontime"
            : r < 0.75
              ? "late"
              : "failed"
      )
    else if (arch === "thin") {
      if (r < 0.3) rent("ontime")
    } else if (arch === "silent") {
      if (m >= 2) rent(r < 0.9 ? "ontime" : "late")
    } else rent(r < 0.88 ? "ontime" : "late")
  }
  const recs =
    arch === "steady"
      ? between(1, 2)
      : arch === "rising" || arch === "silent" || arch === "contested"
        ? 1
        : arch === "slipping" || arch === "shock"
          ? rnd() < 0.5
            ? 1
            : 0
          : 0
  for (let i = 0; i < recs && joined > 3; i++) {
    const from = pick(PAST_LANDLORDS.filter((l) => l !== landlord))
    const m = between(3, joined - 1)
    out.push(ev(m, "rec_yes", `Recommendation: Yes · ${from}`, from))
  }
  if (job && rnd() < 0.55 && joined > 2) {
    const m = between(1, joined - 1)
    out.push(ev(m, "employer", "Employer verified", "Staff"))
  }
  return out
}

const tenants = users.filter((u) => u.type !== "landlord" && u.nid)

export const scoreProfiles: ScoreProfile[] = tenants.map((u, i) => {
  const named = NAMED[u.name]
  const hostel = getHostel(u.hostel)
  let home: string, homeId: string, landlord: string
  const building = named?.home
    ? BUILDINGS.find((b) => b[0] === named.home)!
    : null
  if (building || !hostel) {
    const b = building ?? BUILDINGS[i % BUILDINGS.length]
    homeId = b[0]
    landlord = b[2]
    home = `Flat ${between(1, 6)}${"ABCD"[between(0, 3)]}, ${b[1]}`
  } else {
    homeId = hostel.id
    home = hostel.name
    landlord = hostel.owner
  }
  const arch: Archetype =
    named?.arch ??
    (() => {
      const r = rnd()
      return r < 0.55
        ? "steady"
        : r < 0.7
          ? "rising"
          : r < 0.8
            ? "slipping"
            : r < 0.84
              ? "shock"
              : r < 0.93
                ? "thin"
                : "silent"
    })()
  const joined =
    named?.joined ?? (arch === "thin" ? between(4, 7) : between(6, 23))
  const events = buildEvents(arch, joined, landlord, u.type === "job")
  const profile: ScoreProfile = {
    uid: u.id,
    name: u.name,
    photo: u.photo,
    lid: u.lid,
    kind: u.type,
    area: u.area,
    home,
    homeId,
    landlord,
    joined,
    events,
    rentDue: arch === "slipping" ? -between(1, 6) : between(2, 24),
    failedNow: arch === "slipping" && rnd() < 0.5 ? 1 : 0,
    awaitingConfirm: arch === "silent" ? between(6, 13) : 0,
    notice: false,
    depositDispute: false,
    archetype: arch,
  }
  if (arch === "shock") {
    const m = between(0, 2)
    events.push(
      ev(m, "dispute", `Dispute lost · ${monthName(m)}`, "Staff decision")
    )
  }
  if (u.status === "suspended")
    profile.flag = { kind: "suspended", detail: "Account suspended" }
  return profile
})

const byName = (name: string) => scoreProfiles.find((p) => p.name === name)

/* -------------------------------------------- named people, as HQ knows them */

{
  const n = byName("Nusrat Jahan")
  if (n) {
    n.home = "Flat 2C, Kamrul Villa"
    const oct = n.events.find((e) => e.m === 1 && e.kind !== "start")
    if (oct) Object.assign(oct, { kind: "late", note: "Late rent · Oct" })
    const nov = n.events.find((e) => e.m === 0)
    if (nov)
      Object.assign(nov, { kind: "ontime", note: "Rent paid on time · Nov" })
  }
  const imran = byName("Imran Kabir")
  if (imran) {
    imran.home = "Avenue 3, House 88"
    imran.failedNow = 1
    imran.rentDue = -2
    imran.events = imran.events.filter((e) => e.m !== 0)
    imran.events.push(
      ev(0, "failed", "Failed in-app payment · Nov (card declined)", "App")
    )
  }
  const tamim = byName("Tamim Rahman")
  if (tamim) {
    tamim.events = tamim.events.filter((e) => e.kind !== "dispute")
    tamim.events.push(
      ev(0, "dispute", "Dispute lost: deposit deductions", "Staff decision"),
      ev(0, "rec_no", "Recommendation: No · Rokeya Begum", "Rokeya Begum", {
        contested: "Says the flat was clean at hand-over; photos attached",
      })
    )
    tamim.notice = true
    tamim.depositDispute = true
  }
  const sumaiya = byName("Sumaiya Rahman")
  if (sumaiya)
    sumaiya.events.push(
      ev(0, "rec_yes", "Recommendation: Yes · Kamrul Hasan", "Kamrul Hasan")
    )
  const asif = byName("Asif Iqbal")
  if (asif) {
    asif.home = "Flat 3A, Sector 7 Tower"
    asif.events = asif.events.filter((e) => e.m > 2 || e.kind === "rec_yes")
    asif.events.push(
      ev(2, "late", "Late rent · Sep", "Motaleb Hossain", {
        contested:
          "Bank transfer was on time; landlord confirmed late by mistake",
      }),
      ev(0, "late", "Late rent · Nov", "Motaleb Hossain")
    )
    asif.awaitingConfirm = 0
  }
  const farhana = byName("Farhana Islam")
  if (farhana) {
    farhana.awaitingConfirm = 9
    farhana.events = farhana.events.filter((e) => e.kind !== "employer")
    farhana.events.push(
      ev(1, "employer", "Employer verified · Pathao", "Staff")
    )
  }
  const rafsan = byName("Rafsan Haque")
  if (rafsan) {
    rafsan.home = "House 14, Block C"
    rafsan.awaitingConfirm = 6
  }
  const fahim = byName("Fahim Chowdhury")
  if (fahim)
    fahim.events.push(
      ev(0, "rec_yes", "Recommendation: Yes · Abdul Karim", "Abdul Karim")
    )
  const rakib = byName("Rakib Hossain")
  if (rakib) {
    rakib.flag = {
      kind: "case",
      detail: "Under investigation (CS-1048: reported by 3 hostels)",
    }
    rakib.rentDue = -5
  }
}

/* ---------------------------------------------------------- referrals */

for (let i = 4; i < scoreProfiles.length; i++)
  if (rnd() < 0.3)
    scoreProfiles[i].referredBy = scoreProfiles[between(0, i - 1)].uid
{
  const rakib = byName("Rakib Hossain")
  const afsana = byName("Afsana Mim")
  const free = scoreProfiles.filter(
    (p) => !NAMED[p.name] && p.archetype === "steady"
  )
  if (rakib) {
    if (free[3]) free[3].referredBy = rakib.uid
    if (free[7]) free[7].referredBy = rakib.uid
  }
  if (afsana && free[11]) free[11].referredBy = afsana.uid
}

/* -------------------------------------- a home where several slip at once */

export const homeNotes: Record<string, string> = {}
{
  const counts = new Map<string, ScoreProfile[]>()
  for (const p of scoreProfiles)
    if (p.homeId.startsWith("h"))
      counts.set(p.homeId, [...(counts.get(p.homeId) ?? []), p])
  const [homeId, residents] = [...counts.entries()].sort(
    (a, b) => b[1].length - a[1].length
  )[0] ?? ["", []]
  for (const p of residents.filter((r) => !NAMED[r.name]).slice(0, 3)) {
    p.archetype = "slipping"
    p.events = p.events.filter((e) => e.m > 1 || e.kind !== "ontime")
    p.events.push(
      ev(1, "late", "Late rent · Oct", p.landlord),
      ev(0, "failed", "Failed in-app payment · Nov (bKash)", "App")
    )
    p.failedNow = 1
    p.rentDue = -between(1, 4)
  }
  if (homeId)
    homeNotes[homeId] =
      "bKash payments from this hostel have failed since 20 Nov"
}

/* -------------------------------------------------------- integrity flags */

{
  const steady = scoreProfiles.filter(
    (p) => !NAMED[p.name] && p.archetype === "steady" && !p.referredBy
  )
  for (const p of steady.slice(5, 7)) {
    p.archetype = "inflated"
    p.integrity = {
      kind: "burst",
      from: "Shamima Nasrin",
      detail:
        "Shamima Nasrin posted 7 Yes recommendations on 26 Nov, 5 for people who never rented from her",
    }
    p.events.push(
      ev(
        0,
        "rec_yes",
        "Recommendation: Yes · Shamima Nasrin",
        "Shamima Nasrin",
        {
          suspect: true,
        }
      ),
      ev(
        0,
        "rec_yes",
        "Recommendation: Yes · Shamima Nasrin",
        "Shamima Nasrin",
        {
          suspect: true,
        }
      )
    )
  }
  const other = steady[9]
  if (other) {
    other.archetype = "inflated"
    other.integrity = {
      kind: "no_tenancy",
      from: "Jahangir Alam",
      detail:
        "Recommended by Jahangir Alam, with no tenancy or rent record between them",
    }
    other.events.push(
      ev(1, "rec_yes", "Recommendation: Yes · Jahangir Alam", "Jahangir Alam", {
        suspect: true,
      })
    )
  }
}

/* ------------------------------------------------------ HQ actions (log) */

export type ActionId =
  | "remind"
  | "grace"
  | "hold"
  | "ask_landlord"
  | "ask_rec"
  | "employer"
  | "review"
  | "freeze"
  | "case"
  | "call"
  | "watch"

export type Intervention = {
  id: string
  uid: string
  action: ActionId
  by: string
  when: string
  note: string
  status: "Active" | "Done" | "Ended"
  until?: string
  /** Score when the action was taken. */
  baseline: number
  /** Settled result for older actions; new ones compare with the score now. */
  outcome?: "Recovered" | "No change" | "Still slipping"
  caseId?: string
}

const STAFF = ["Mitu Akter", "Arif Hossain", "Nadia Sultana", "Sabbir Ahmed"]
const PAST: [ActionId, number, number][] = [
  // action, times used, how many recovered within 30 days
  ["remind", 14, 10],
  ["grace", 6, 5],
  ["hold", 5, 3],
  ["ask_landlord", 7, 6],
  ["ask_rec", 5, 2],
  ["employer", 4, 2],
  ["review", 3, 3],
  ["call", 4, 3],
  ["case", 3, 1],
]

export const interventions: Intervention[] = []
{
  let n = 400
  const pool = scoreProfiles.filter((p) => !p.integrity)
  for (const [action, used, ok] of PAST)
    for (let i = 0; i < used; i++) {
      const p = pick(pool)
      interventions.push({
        id: `IV-${n++}`,
        uid: p.uid,
        action,
        by: pick(STAFF),
        when: `${between(1, 27)} ${pick(["Oct", "Nov"])}`,
        note: "",
        status: "Done",
        baseline: 0,
        outcome:
          i < ok ? "Recovered" : rnd() < 0.5 ? "No change" : "Still slipping",
      })
    }
}

{
  const farhana = scoreProfiles.find((p) => p.name === "Farhana Islam")
  const rakib = scoreProfiles.find((p) => p.name === "Rakib Hossain")
  if (farhana)
    interventions.unshift({
      id: "IV-398",
      uid: farhana.uid,
      action: "ask_landlord",
      by: "Nadia Sultana",
      when: "26 Nov",
      note: "Deposit and October rent both waiting on Abdul Karim",
      status: "Active",
      until: "3 Dec",
      baseline: -1,
    })
  if (rakib) {
    rakib.watch = true
    interventions.unshift({
      id: "IV-399",
      uid: rakib.uid,
      action: "watch",
      by: "Mitu Akter",
      when: "23 Nov",
      note: "Named in CS-1048",
      status: "Active",
      baseline: -1,
    })
  }
}

/** Driver counts 30 days ago, for the radar's comparison ring. */
export const RADAR_LAST_MONTH: Record<string, number> = {
  rent: 6,
  falling: 4,
  silent: 2,
  thin: 7,
  disputes: 2,
  network: 2,
  integrity: 0,
}

/* ---------------------------------------------------- signal settings */

export type SignalKind =
  | "falling"
  | "rent"
  | "silent"
  | "contested"
  | "edge"
  | "thin"
  | "cluster"
  | "exposure"
  | "integrity"
  | "moveout"

export type SignalSetting = {
  id: SignalKind
  label: string
  group: "Score" | "Rent" | "Network" | "Integrity"
  /** What sets it off; `{t}` is the threshold. */
  rule: string
  on: boolean
  t?: number
  unit?: string
  min?: number
  max?: number
}

export const signalSettings: SignalSetting[] = [
  {
    id: "falling",
    label: "Score falling",
    group: "Score",
    rule: "Down at least {t} over the last 3 months",
    on: true,
    t: 6,
    unit: "points",
    min: 2,
    max: 30,
  },
  {
    id: "edge",
    label: "Close to a lower band",
    group: "Score",
    rule: "Within {t} of the band below, while slipping",
    on: true,
    t: 3,
    unit: "points",
    min: 1,
    max: 10,
  },
  {
    id: "rent",
    label: "Rent stress",
    group: "Rent",
    rule: "{t} late or failed months in the last 6, a failed payment now, or rent overdue",
    on: true,
    t: 2,
    min: 1,
    max: 6,
  },
  {
    id: "moveout",
    label: "Moving out in a dispute",
    group: "Rent",
    rule: "Notice served while the deposit return is disputed",
    on: true,
  },
  {
    id: "silent",
    label: "Landlord not confirming",
    group: "Network",
    rule: "A payment has waited {t} for the landlord; it doesn't count until confirmed (R0.13)",
    on: true,
    t: 5,
    unit: "days",
    min: 1,
    max: 30,
  },
  {
    id: "thin",
    label: "Thin network",
    group: "Network",
    rule: "No recommendations and under {t} confirmed on time after 4 months",
    on: true,
    t: 3,
    unit: "months",
    min: 1,
    max: 12,
  },
  {
    id: "cluster",
    label: "Home under strain",
    group: "Network",
    rule: "{t} in the same home slipping at once",
    on: true,
    t: 3,
    unit: "people",
    min: 2,
    max: 10,
  },
  {
    id: "exposure",
    label: "Linked to a risky account",
    group: "Network",
    rule: "Invited by an account that is suspended or under investigation",
    on: true,
  },
  {
    id: "contested",
    label: "Contested entry",
    group: "Integrity",
    rule: "The tenant disputes an entry that still counts",
    on: true,
  },
  {
    id: "integrity",
    label: "Score may be inflated",
    group: "Integrity",
    rule: "Points from a burst of recommendations or a landlord they never rented from",
    on: true,
  },
]
