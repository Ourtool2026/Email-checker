/*
 * The MyStay ID tenant and landlord app, as HQ sees it (sample data).
 * Rules carry their PRD numbers (R0.1 …) from the app spec; journeys are J1–J14.
 * Config values have a `live` value (what the app runs now) and a `draft`
 * (what HQ staff are changing); Publish copies drafts to live (lib/app-config.ts).
 */

export type Role = "t" | "l"

export const JOURNEYS: { id: string; name: string; role: "t" | "l" | "a" }[] = [
  { id: "J1", name: "Sign up and verify ID", role: "a" },
  { id: "J2", name: "Landlord: list a property", role: "l" },
  { id: "J3", name: "Find a home, book a visit", role: "t" },
  { id: "J4", name: "Send a rental request", role: "t" },
  { id: "J5", name: "Review and accept a request", role: "l" },
  { id: "J6", name: "Agreement and signing", role: "a" },
  { id: "J7", name: "Move-in", role: "a" },
  { id: "J8", name: "Monthly rent and records", role: "a" },
  { id: "J9", name: "Messaging", role: "a" },
  { id: "J10", name: "Notice and move-out", role: "a" },
  { id: "J11", name: "Recommendation", role: "l" },
  { id: "J12", name: "Disputes and reporting", role: "a" },
  { id: "J13", name: "Living stage, hostels and QR", role: "t" },
  { id: "J14", name: "Landlord setup and tenants", role: "l" },
]

/* ------------------------------------------------------------ rules */

export type RuleParam = {
  id: string
  rule: string
  area: string
  label: string
  /** Shown after the number: "৳", "days", "hours", "points" … */
  unit: string
  kind: "number" | "toggle"
  live: number | boolean
  draft: number | boolean
  min?: number
  max?: number
  /** One line on what changing it does in the app. */
  hint?: string
}

const p = (
  id: string,
  rule: string,
  area: string,
  label: string,
  value: number | boolean,
  unit = "",
  extra: Partial<RuleParam> = {}
): RuleParam => ({
  id,
  rule,
  area,
  label,
  unit,
  kind: typeof value === "boolean" ? "toggle" : "number",
  live: value,
  draft: value,
  ...extra,
})

export const RULE_AREAS = [
  "Sign-up and ID",
  "Listings",
  "Visits and requests",
  "Agreements",
  "Rent",
  "Living Score",
  "Move-out",
  "Disputes",
  "Messaging and account",
]

export const rules: RuleParam[] = [
  p("fee_tenant", "R1.2", "Sign-up and ID", "Tenant one-time fee", 100, "৳", {
    min: 0,
    max: 2000,
  }),
  p(
    "fee_landlord",
    "R1.2",
    "Sign-up and ID",
    "Landlord one-time fee",
    599,
    "৳",
    { min: 0, max: 5000 }
  ),
  p(
    "fee_invited_free",
    "R1.2",
    "Sign-up and ID",
    "Invited tenants sign up free",
    true,
    "",
    { hint: "Tenants who claim a Living ID from a landlord's SMS pay nothing." }
  ),
  p(
    "otp_tries",
    "J1",
    "Sign-up and ID",
    "Wrong OTP codes before lock",
    5,
    "tries",
    { min: 3, max: 10 }
  ),
  p("otp_lock", "J1", "Sign-up and ID", "OTP lock time", 15, "minutes", {
    min: 5,
    max: 120,
  }),
  p("otp_resend", "J1", "Sign-up and ID", "Resend code after", 30, "seconds", {
    min: 15,
    max: 120,
  }),
  p(
    "review_target",
    "R1.4",
    "Sign-up and ID",
    "ID review target",
    6,
    "working hours",
    { min: 1, max: 48 }
  ),
  p(
    "reject_two_staff",
    "R1.4",
    "Sign-up and ID",
    "Two staff needed to reject",
    true
  ),
  p(
    "refund_days",
    "R1.3",
    "Sign-up and ID",
    "Refund after rejection within",
    7,
    "days",
    { min: 1, max: 30 }
  ),
  p(
    "nid_retention",
    "R1.5",
    "Sign-up and ID",
    "Delete NID images after decision",
    30,
    "days",
    { min: 7, max: 90 }
  ),
  p(
    "lookup_cap",
    "R0.5",
    "Sign-up and ID",
    "ID lookups per landlord per day",
    20,
    "lookups",
    { min: 0, max: 100 }
  ),
  p("min_photos", "R2.5", "Listings", "Photos needed to publish", 5, "photos", {
    min: 1,
    max: 20,
  }),
  p(
    "proof_first_unit",
    "R2.1",
    "Listings",
    "First unit waits for ownership proof",
    true,
    "",
    { hint: "Off: a new building's first unit publishes without staff review." }
  ),
  p("qr_replacement", "J14", "Listings", "Replacement QR sticker", 150, "৳", {
    min: 0,
    max: 1000,
  }),
  p(
    "qr_radius",
    "J13",
    "Listings",
    '"I live here" must be within',
    300,
    "metres",
    { min: 50, max: 2000 }
  ),
  p(
    "max_visits",
    "R3.2",
    "Visits and requests",
    "Upcoming visits per tenant",
    3,
    "visits",
    { min: 1, max: 10 }
  ),
  p(
    "visit_cancel",
    "R3.3",
    "Visits and requests",
    "Free cancellation until",
    2,
    "hours before",
    { min: 0, max: 48 }
  ),
  p(
    "visit_days",
    "J3",
    "Visits and requests",
    "Visit slots shown ahead",
    14,
    "days",
    { min: 3, max: 60 }
  ),
  p(
    "no_friday",
    "J3",
    "Visits and requests",
    "No visit slots on Fridays",
    true
  ),
  p(
    "max_requests",
    "R4.1",
    "Visits and requests",
    "Open requests per tenant",
    5,
    "requests",
    { min: 1, max: 20 }
  ),
  p(
    "request_expiry",
    "R4.2",
    "Visits and requests",
    "Request expires if undecided after",
    7,
    "days",
    { min: 1, max: 30 }
  ),
  p(
    "agreement_expiry",
    "R6.4",
    "Agreements",
    "Unsigned agreement expires after",
    7,
    "days",
    { min: 1, max: 30 }
  ),
  p(
    "sign_nudge",
    "J6",
    "Agreements",
    "Signing reminder at most every",
    24,
    "hours",
    { min: 6, max: 168 }
  ),
  p(
    "legal_wording_ok",
    "R6.7",
    "Agreements",
    "Signature wording confirmed by legal counsel",
    false,
    "",
    { hint: "Must be on before e-signing goes live (R6.7)." }
  ),
  p("grace_days", "R8.3", "Rent", "Grace days after the due day", 3, "days", {
    min: 0,
    max: 15,
  }),
  p("remind_before", "R8.6", "Rent", "First rent reminder", 3, "days before", {
    min: 0,
    max: 10,
  }),
  p("rent_fee", "R8.1", "Rent", "MyStay ID fee on rent", 0, "%", {
    min: 0,
    max: 5,
    hint: "R8.1 promises no fee on rent.",
  }),
  p(
    "deposit_confirm",
    "J7",
    "Rent",
    "Deposit unconfirmed warning after",
    7,
    "days",
    { min: 1, max: 30 }
  ),
  p(
    "score_start",
    "R0.13",
    "Living Score",
    "Starting score when verified",
    30,
    "points",
    { min: 0, max: 100 }
  ),
  p(
    "score_ontime",
    "R8.3",
    "Living Score",
    "Rent month paid on time",
    2,
    "points",
    {
      min: 0,
      max: 10,
      hint: "The spec says paying on time raises the score but gives no number; this is the value the app uses.",
    }
  ),
  p("score_late", "R8.3", "Living Score", "Late rent", -3, "points", {
    min: -20,
    max: 0,
  }),
  p(
    "score_failed",
    "R8.3",
    "Living Score",
    "Failed in-app payment",
    -2,
    "points",
    { min: -20, max: 0 }
  ),
  p(
    "score_rec",
    "R11.2",
    "Living Score",
    'Recommendation "Yes"',
    10,
    "points",
    { min: 0, max: 30 }
  ),
  p(
    "score_rec_cap",
    "R11.2",
    "Living Score",
    "Most points from recommendations",
    20,
    "points",
    { min: 0, max: 50 }
  ),
  p(
    "score_employer",
    "R1.7",
    "Living Score",
    "Employer verified",
    5,
    "points",
    { min: 0, max: 20 }
  ),
  p("score_dispute", "R12.4", "Living Score", "Dispute lost", -10, "points", {
    min: -30,
    max: 0,
  }),
  p(
    "penalty_fade",
    "R0.12",
    "Living Score",
    "Penalties fade after",
    24,
    "months",
    { min: 6, max: 60 }
  ),
  p("notice_days", "R10.1", "Move-out", "Notice period", 30, "days", {
    min: 7,
    max: 90,
  }),
  p(
    "return_confirm",
    "R10.3",
    "Move-out",
    "Deposit return: answer within",
    7,
    "days",
    { min: 1, max: 30 }
  ),
  p(
    "rec_deadline",
    "R11.1",
    "Move-out",
    "Recommendation deadline",
    30,
    "days",
    { min: 7, max: 90 }
  ),
  p(
    "rec_daily",
    "J11",
    "Move-out",
    "Daily reminders to write it for",
    7,
    "days",
    { min: 0, max: 30 }
  ),
  p(
    "rec_reply",
    "R11.3",
    "Move-out",
    "Tenant reply length",
    300,
    "characters",
    { min: 50, max: 1000 }
  ),
  p(
    "dispute_decide",
    "R12.1",
    "Disputes",
    "Staff decide within",
    10,
    "working days",
    { min: 1, max: 30 }
  ),
  p(
    "dispute_respond",
    "R12.2",
    "Disputes",
    "Other side responds within",
    5,
    "days",
    { min: 1, max: 14 }
  ),
  p("appeal_days", "R12.5", "Disputes", "Appeal window", 7, "days", {
    min: 0,
    max: 30,
  }),
  p(
    "disputes_on_id",
    "R0.9",
    "Disputes",
    "Show disputes on the Living ID",
    false,
    "",
    {
      hint: "v1 keeps disputes off the ID; a lost dispute still affects the score.",
    }
  ),
  p(
    "phone_warning",
    "R9.2",
    "Messaging and account",
    "Warn when a phone number is typed in chat",
    true
  ),
  p(
    "help_reply",
    "App",
    "Messaging and account",
    "Support replies within",
    1,
    "working days",
    { min: 1, max: 5 }
  ),
  p(
    "delete_blocked",
    "R13.2",
    "Messaging and account",
    "Block deletion during a tenancy or dispute",
    true
  ),
]

/* --------------------------------------------------------- features */

export type Feature = {
  id: string
  label: string
  journey: string
  roles: Role[]
  live: boolean
  draft: boolean
  /** Share of users who get it, 0–100. */
  rollout: number
  draftRollout: number
  note?: string
}

const f = (
  id: string,
  label: string,
  journey: string,
  roles: Role[],
  on = true,
  rollout = 100,
  note?: string
): Feature => ({
  id,
  label,
  journey,
  roles,
  live: on,
  draft: on,
  rollout,
  draftRollout: rollout,
  note,
})

export const features: Feature[] = [
  f("signup_tenant", "New tenant sign-ups", "J1", ["t"]),
  f("signup_landlord", "New landlord sign-ups", "J1", ["l"]),
  f("employer_verify", "Employer verification", "J1", ["t"]),
  f("list_property", "List a property", "J2", ["l"]),
  f("visit_windows", "Visit windows and booking", "J3", ["t", "l"]),
  f("map_search", "Map search", "J3", ["t"]),
  f("notify_me", '"Notify me" saved searches', "J3", ["t"]),
  f("requests", "Rental requests", "J4", ["t", "l"]),
  f("id_lookup", "Look up a Living ID", "J5", ["l"]),
  f(
    "esign",
    "Agreements and e-signing",
    "J6",
    ["t", "l"],
    false,
    0,
    "Waits for legal sign-off on the wording (R6.7)."
  ),
  f("custom_clauses", "Custom clauses", "J6", ["l"]),
  f("pay_bkash", "Pay rent: bKash", "J8", ["t"]),
  f(
    "pay_nagad",
    "Pay rent: Nagad",
    "J8",
    ["t"],
    false,
    0,
    "Provider contract pending."
  ),
  f(
    "pay_rocket",
    "Pay rent: Rocket",
    "J8",
    ["t"],
    false,
    0,
    "Provider contract pending."
  ),
  f("pay_card", "Pay rent: card", "J8", ["t"]),
  f("pay_bank", "Pay rent: bank transfer", "J8", ["t"]),
  f("outside_pay", "Record outside payments", "J8", ["t", "l"]),
  f("messaging", "Messaging", "J9", ["t", "l"]),
  f("move_out", "Notice and move-out", "J10", ["t", "l"]),
  f("recommendations", "Recommendations", "J11", ["l"]),
  f("disputes", "Disputes and appeals", "J12", ["t", "l"]),
  f("hostel_seats", "Hostel and mess seats", "J13", ["t"]),
  f("stay_levels", "Stay Levels", "J13", ["t"]),
  f(
    "building_qr",
    "Building QR stickers",
    "J13",
    ["t", "l"],
    true,
    50,
    "Half of landlords while sticker printing scales up."
  ),
  f("invite_landlord", "Invite my landlord", "J13", ["t"]),
  f("claim_sms", "Claim a Living ID from SMS", "J13", ["t"]),
  f("add_tenants", "Add current tenants", "J14", ["l"]),
  f("share_links", "Share links for the Living ID", "ID", ["t"]),
  f("vehicles", "Vehicles on the Living ID", "ID", ["t"], true, 25),
  f("bangla", "Bangla language", "App", ["t", "l"]),
  f("dark_mode", "Dark mode", "App", ["t", "l"]),
]

export type AppSettings = {
  maintenance: boolean
  maintenanceText: string
  minVersion: string
  latestVersion: string
  defaultLanguage: "en" | "bn"
  defaultTheme: "auto" | "light" | "dark"
}

export const appSettings: { live: AppSettings; draft: AppSettings } = {
  live: {
    maintenance: false,
    maintenanceText: "We're improving MyStay ID. Back in about 30 minutes.",
    minVersion: "5.0.0",
    latestVersion: "5.2.1",
    defaultLanguage: "en",
    defaultTheme: "auto",
  },
  draft: {
    maintenance: false,
    maintenanceText: "We're improving MyStay ID. Back in about 30 minutes.",
    minVersion: "5.0.0",
    latestVersion: "5.2.1",
    defaultLanguage: "en",
    defaultTheme: "auto",
  },
}

/* ---------------------------------------------------- notifications */

export const CHANNELS = ["push", "sms", "email"] as const
export type Channel = (typeof CHANNELS)[number]

export type NotifyEvent = {
  id: string
  label: string
  journey: string
  to: string
  live: Record<Channel, boolean>
  draft: Record<Channel, boolean>
  locked?: Channel[]
}

const n = (
  id: string,
  label: string,
  journey: string,
  to: string,
  push: boolean,
  sms: boolean,
  email: boolean,
  locked: Channel[] = []
): NotifyEvent => ({
  id,
  label,
  journey,
  to,
  live: { push, sms, email },
  draft: { push, sms, email },
  locked,
})

export const notifyEvents: NotifyEvent[] = [
  n("otp", "Sign-in code", "J1", "Everyone", false, true, false, ["sms"]),
  n("id_verified", "Living ID verified", "J1", "Everyone", true, true, true),
  n("id_retake", "Needs a retake", "J1", "Everyone", true, true, false),
  n("visit_booked", "Visit booked", "J3", "Landlord", true, false, false),
  n("visit_reminder", "Visit tomorrow", "J3", "Both", true, true, false),
  n("request_new", "New rental request", "J4", "Landlord", true, true, false),
  n(
    "request_decided",
    "Request accepted or declined",
    "J5",
    "Tenant",
    true,
    true,
    false
  ),
  n(
    "agreement_sent",
    "Agreement ready to sign",
    "J6",
    "Tenant",
    true,
    true,
    true
  ),
  n(
    "agreement_active",
    "Agreement active (PDF)",
    "J6",
    "Both",
    true,
    false,
    true,
    ["email"]
  ),
  n("rent_due_soon", "Rent due soon", "J8", "Tenant", true, true, false),
  n("rent_due", "Rent due today", "J8", "Tenant", true, true, false),
  n("rent_late", "Rent late", "J8", "Both", true, true, false),
  n("rent_received", "Rent received", "J8", "Landlord", true, false, false),
  n(
    "payment_confirm",
    "Confirm a recorded payment",
    "J8",
    "Both",
    true,
    false,
    false
  ),
  n("message", "New message", "J9", "Both", true, false, false),
  n("notice_given", "Notice given", "J10", "Both", true, true, true),
  n(
    "deposit_return",
    "Deposit return to confirm",
    "J10",
    "Tenant",
    true,
    true,
    false
  ),
  n(
    "rec_reminder",
    "Write a recommendation",
    "J11",
    "Landlord",
    true,
    false,
    false
  ),
  n("dispute_update", "Dispute update", "J12", "Both", true, true, true),
  n("lookup_viewed", "Your ID was viewed", "ID", "Tenant", true, false, false),
]

/* ------------------------------------------------- homes and QR */

export const UNIT_STATUS = [
  "Draft",
  "Waiting for approval",
  "Published",
  "Agreement in progress",
  "Rented",
] as const

export const appUnits: any[] = [
  {
    id: "u1",
    title: "Flat 5B, Kamrul Villa",
    area: "Dhanmondi",
    landlord: "Kamrul Hasan",
    rent: 28500,
    status: "Published",
    photos: 8,
    views: 412,
    requests: 3,
    reported: false,
  },
  {
    id: "u2",
    title: "House 14, Block C",
    area: "Bashundhara R/A",
    landlord: "Rokeya Begum",
    rent: 22000,
    status: "Published",
    photos: 6,
    views: 288,
    requests: 2,
    reported: false,
  },
  {
    id: "u3",
    title: "Flat 3A, Sector 7",
    area: "Uttara",
    landlord: "Abdul Karim",
    rent: 16500,
    status: "Agreement in progress",
    photos: 5,
    views: 190,
    requests: 4,
    reported: false,
  },
  {
    id: "u4",
    title: "Avenue 3, House 88",
    area: "Mirpur DOHS",
    landlord: "Motaleb Hossain",
    rent: 32000,
    status: "Waiting for approval",
    photos: 9,
    views: 0,
    requests: 0,
    reported: false,
  },
  {
    id: "u5",
    title: "Block D, Road 4",
    area: "Lalmatia",
    landlord: "Shamima Nasrin",
    rent: 13000,
    status: "Published",
    photos: 5,
    views: 156,
    requests: 1,
    reported: true,
    reportReason: "Photos look like a different flat",
  },
  {
    id: "u6",
    title: "Flat 2C, Kamrul Villa",
    area: "Dhanmondi",
    landlord: "Kamrul Hasan",
    rent: 26000,
    status: "Rented",
    photos: 7,
    views: 0,
    requests: 0,
    reported: false,
  },
  {
    id: "u7",
    title: "Flat 6A, Green Tower",
    area: "Mohammadpur",
    landlord: "Kamal Uddin",
    rent: 18000,
    status: "Draft",
    photos: 3,
    views: 0,
    requests: 0,
    reported: false,
  },
  {
    id: "u8",
    title: "House 9, Road 11",
    area: "Banani",
    landlord: "Hasina Akter",
    rent: 45000,
    status: "Waiting for approval",
    photos: 12,
    views: 0,
    requests: 0,
    reported: false,
  },
]

export const ownershipProofs: any[] = [
  {
    id: "op1",
    building: "Avenue 3, House 88",
    area: "Mirpur DOHS",
    landlord: "Motaleb Hossain",
    doc: "Utility bill (DESCO, Oct 2026)",
    when: "40 min ago",
    match: true,
    done: false,
  },
  {
    id: "op2",
    building: "House 9, Road 11",
    area: "Banani",
    landlord: "Hasina Akter",
    doc: "Deed (registered 2011)",
    when: "3 hrs ago",
    match: false,
    mismatch: 'Name on the deed is "Hasina Begum"',
    done: false,
  },
  {
    id: "op3",
    building: "Green Tower",
    area: "Mohammadpur",
    landlord: "Kamal Uddin",
    doc: "Utility bill (WASA, Sep 2026)",
    when: "Yesterday",
    match: true,
    done: false,
  },
]

export const QR_STEPS = [
  "Locked",
  "Verifying",
  "Printing",
  "Shipped",
  "Delivered",
  "Active",
] as const

export const qrOrders: any[] = [
  {
    id: "QR-2041",
    building: "Kamrul Villa",
    landlord: "Kamrul Hasan",
    area: "Dhanmondi",
    step: "Active",
    code: "KV-7Q2M",
    paid: 0,
    note: "",
  },
  {
    id: "QR-2056",
    building: "House 14, Block C",
    landlord: "Rokeya Begum",
    area: "Bashundhara R/A",
    step: "Shipped",
    code: "HB-4T8K",
    paid: 0,
    note: "Courier: Pathao, due Sat",
  },
  {
    id: "QR-2059",
    building: "Sector 7 Residence",
    landlord: "Abdul Karim",
    area: "Uttara",
    step: "Printing",
    code: "SR-9W1D",
    paid: 0,
    note: "",
  },
  {
    id: "QR-2062",
    building: "Avenue 3, House 88",
    landlord: "Motaleb Hossain",
    area: "Mirpur DOHS",
    step: "Locked",
    code: "AH-2L6P",
    paid: 0,
    note: "Waiting for ownership proof",
  },
  {
    id: "QR-2063",
    building: "Kamrul Villa",
    landlord: "Kamrul Hasan",
    area: "Dhanmondi",
    step: "Verifying",
    code: "KV-8R3N",
    paid: 150,
    note: "Replacement: old sticker damaged",
  },
]

/* ------------------------------------------------------- tenancies */

export const appRequests: any[] = [
  {
    id: "RQ-881",
    tenant: "Nusrat Jahan",
    unit: "Flat 5B, Kamrul Villa",
    household: "Couple",
    sent: "2 days ago",
    status: "Viewed",
    expiresIn: 5,
  },
  {
    id: "RQ-879",
    tenant: "Tanvir Hasan",
    unit: "Flat 5B, Kamrul Villa",
    household: "Bachelor male",
    sent: "3 days ago",
    status: "Sent",
    expiresIn: 4,
  },
  {
    id: "RQ-874",
    tenant: "Farhana Islam",
    unit: "Flat 3A, Sector 7",
    household: "Students",
    sent: "5 days ago",
    status: "Accepted",
    expiresIn: null,
  },
  {
    id: "RQ-870",
    tenant: "Rakib Hossain",
    unit: "House 14, Block C",
    household: "Family",
    sent: "6 days ago",
    status: "Sent",
    expiresIn: 1,
  },
  {
    id: "RQ-866",
    tenant: "Sadia Afrin",
    unit: "Block D, Road 4",
    household: "Couple",
    sent: "8 days ago",
    status: "Expired",
    expiresIn: null,
  },
]

export const appVisits: any[] = [
  {
    id: "V-312",
    tenant: "Nusrat Jahan",
    unit: "Flat 5B, Kamrul Villa",
    when: "Sat 29 Nov, 5:00 pm",
    status: "Booked",
  },
  {
    id: "V-309",
    tenant: "Mehedi Hasan",
    unit: "House 14, Block C",
    when: "Fri 28 Nov, 11:00 am",
    status: "Cancelled late",
    note: "Recorded, no penalty (R3.3)",
  },
  {
    id: "V-305",
    tenant: "Ishrat Jahan",
    unit: "Flat 3A, Sector 7",
    when: "Thu 27 Nov, 6:00 pm",
    status: "No-show",
  },
]

export const agreements: any[] = [
  {
    id: "AG-140",
    unit: "Flat 3A, Sector 7",
    parties: ["Abdul Karim", "Farhana Islam"],
    version: 2,
    signed: ["Farhana Islam"],
    sent: "1 day ago",
    status: "Waiting for signatures",
    clauses: 2,
  },
  {
    id: "AG-137",
    unit: "Flat 2C, Kamrul Villa",
    parties: ["Kamrul Hasan", "Nusrat Jahan"],
    version: 1,
    signed: ["Kamrul Hasan", "Nusrat Jahan"],
    sent: "1 Mar 2024",
    status: "Active",
    clauses: 1,
  },
  {
    id: "AG-133",
    unit: "Block D, Road 4",
    parties: ["Shamima Nasrin", "Sadia Afrin"],
    version: 3,
    signed: [],
    sent: "9 days ago",
    status: "Expired",
    clauses: 4,
  },
]

export const AGREEMENT_FIELDS = [
  ["Rent per month", true],
  ["Deposit", true],
  ["Start date", true],
  ["Term (months)", true],
  ["Rent due day", true],
  ["Notice period", true],
  ["Utilities included", true],
  ["Household and occupants", true],
  ["Pets allowed", true],
  ["Parties and Living IDs", false],
  ["Governing law (Bangladesh)", false],
  ["Dispute process (MyStay ID)", false],
] as const

export const rentRecords: any[] = [
  {
    id: "PAY-5521",
    tenant: "Nusrat Jahan",
    unit: "Flat 2C, Kamrul Villa",
    month: "Nov 2026",
    amount: 26000,
    method: "bKash",
    status: "Paid on time",
    confirmed: true,
  },
  {
    id: "PAY-5518",
    tenant: "Rafsan Haque",
    unit: "House 14, Block C",
    month: "Nov 2026",
    amount: 22000,
    method: "Outside: cash",
    status: "Waiting for confirmation",
    confirmed: false,
  },
  {
    id: "PAY-5510",
    tenant: "Imran Kabir",
    unit: "Avenue 3, House 88",
    month: "Nov 2026",
    amount: 32000,
    method: "Card",
    status: "Failed",
    confirmed: false,
    reason: "Card declined by issuer",
  },
  {
    id: "PAY-5503",
    tenant: "Asif Iqbal",
    unit: "Flat 3A, Sector 7",
    month: "Oct 2026",
    amount: 16500,
    method: "Outside: bank",
    status: "Something's wrong",
    confirmed: false,
    reason: "Landlord says ৳8,000 was received, not ৳16,500",
  },
  {
    id: "PAY-5497",
    tenant: "Nusrat Jahan",
    unit: "Flat 2C, Kamrul Villa",
    month: "Oct 2026",
    amount: 26000,
    method: "bKash",
    status: "Paid late",
    confirmed: true,
  },
]

export const deposits: any[] = [
  {
    id: "DP-88",
    tenant: "Nusrat Jahan",
    landlord: "Kamrul Hasan",
    amount: 52000,
    recorded: "1 Mar 2024",
    confirmed: true,
    status: "Held by landlord",
  },
  {
    id: "DP-91",
    tenant: "Farhana Islam",
    landlord: "Abdul Karim",
    amount: 33000,
    recorded: "9 days ago",
    confirmed: false,
    status: "Unconfirmed for 9 days",
  },
  {
    id: "DP-74",
    tenant: "Tamim Rahman",
    landlord: "Rokeya Begum",
    amount: 40000,
    recorded: "Returned 20 Nov",
    confirmed: false,
    status: "Return disputed",
    deductions: [
      ["Broken window", 3500],
      ["Repainting", 6000],
    ],
  },
]

export const recommendations: any[] = [
  {
    id: "RC-61",
    tenant: "Tamim Rahman",
    landlord: "Rokeya Begum",
    yes: false,
    text: "Left the flat dirty and argued about the deposit.",
    posted: "21 Nov",
    disputed: true,
    removed: false,
  },
  {
    id: "RC-58",
    tenant: "Sumaiya Rahman",
    landlord: "Kamrul Hasan",
    yes: true,
    text: "Paid on time for two years, kept the flat spotless.",
    posted: "14 Nov",
    disputed: false,
    removed: false,
  },
  {
    id: "RC-55",
    tenant: "Fahim Chowdhury",
    landlord: "Abdul Karim",
    yes: true,
    text: "Quiet, reliable tenant.",
    posted: "2 Nov",
    disputed: false,
    removed: false,
  },
]

/* ------------------------------------------------------ Living Score */

export const scoreLedger: any[] = [
  {
    id: "SL-9012",
    who: "Nusrat Jahan",
    lid: "482915",
    event: "Rent paid on time · Nov",
    points: 2,
    when: "Today",
    source: "App",
    removed: false,
  },
  {
    id: "SL-9008",
    who: "Imran Kabir",
    lid: "715737",
    event: "Failed in-app payment",
    points: -2,
    when: "Today",
    source: "App",
    removed: false,
  },
  {
    id: "SL-8996",
    who: "Tamim Rahman",
    lid: "620418",
    event: "Dispute lost: deposit deductions",
    points: -10,
    when: "21 Nov",
    source: "Staff decision",
    removed: false,
  },
  {
    id: "SL-8990",
    who: "Sumaiya Rahman",
    lid: "553102",
    event: "Recommendation: Yes",
    points: 10,
    when: "14 Nov",
    source: "Landlord",
    removed: false,
  },
  {
    id: "SL-8977",
    who: "Asif Iqbal",
    lid: "715441",
    event: "Late rent · Sep",
    points: -3,
    when: "8 Oct",
    source: "App",
    removed: false,
    contested: "Bank transfer was on time; landlord confirmed late by mistake",
  },
  {
    id: "SL-8960",
    who: "Farhana Islam",
    lid: "967142",
    event: "Employer verified · Pathao",
    points: 5,
    when: "2 Oct",
    source: "Staff",
    removed: false,
  },
]

export const idLookups: any[] = [
  { landlord: "Kamrul Hasan", today: 6, week: 31, flagged: false },
  { landlord: "Abdul Karim", today: 2, week: 9, flagged: false },
  {
    landlord: "Shamima Nasrin",
    today: 20,
    week: 118,
    flagged: true,
    why: "Hit the daily cap 5 days in a row",
  },
  { landlord: "Rokeya Begum", today: 1, week: 4, flagged: false },
]

/* ------------------------------------------------------- publishing */

export const appConfig = {
  version: 14,
  publishedAt: "24 Nov 2026, 4:10 pm",
  publishedBy: "Arif Hossain",
  history: [
    {
      version: 14,
      when: "24 Nov 2026, 4:10 pm",
      by: "Arif Hossain",
      changes: ["Building QR stickers: 25% → 50%"],
    },
    {
      version: 13,
      when: "18 Nov 2026, 11:02 am",
      by: "Sabbir Ahmed",
      changes: ["Grace days after the due day: 2 → 3"],
    },
    {
      version: 12,
      when: "9 Nov 2026, 6:45 pm",
      by: "Mitu Akter",
      changes: [
        "Wrong OTP codes before lock: 6 → 5",
        "OTP lock time: 10 → 15 minutes",
      ],
    },
  ] as { version: number; when: string; by: string; changes: string[] }[],
}
