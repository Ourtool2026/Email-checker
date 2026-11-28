"use client"

import { useState } from "react"
import {
  BellRingIcon,
  BookUserIcon,
  EyeIcon,
  FlagIcon,
  HistoryIcon,
  HomeIcon,
  NetworkIcon,
  RadarIcon,
  SettingsIcon,
  ShieldAlertIcon,
  SnowflakeIcon,
  TargetIcon,
  UsersIcon,
} from "lucide-react"
import { PolarAngleAxis, PolarGrid, Radar, RadarChart } from "recharts"

import { useHQ } from "@/components/shell/hq-context"
import { PageHeader } from "@/components/shared/page-header"
import { FilterChips } from "@/components/shared/filter-chips"
import { InsightStats } from "@/components/kit/stats"
import { BulkAction, BulkBar, SearchField } from "@/components/kit/toolbar"
import { useConfirm } from "@/components/kit/confirm"
import { Avatar } from "@/components/hq/avatar"
import { Badge } from "@/components/hq/badge"
import { Button } from "@/components/hq/button"
import { Card } from "@/components/hq/card"
import { Dialog } from "@/components/hq/dialog"
import { EmptyState } from "@/components/hq/empty-state"
import { Field, Input, Textarea } from "@/components/hq/input"
import { Progress } from "@/components/hq/progress"
import { Switch } from "@/components/hq/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/hq/table"
import { Tabs } from "@/components/hq/tabs"
import { toast } from "@/components/hq/toast"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { Checkbox } from "@/components/ui/checkbox"
import {
  ActionButton,
  EndActionButton,
  RowMenu,
  useActor,
  useGuard,
  useScoreGate,
} from "@/components/score/actions"
import {
  ACTION_ICON,
  Delta,
  RiskChip,
  ScoreMark,
  SignalChips,
} from "@/components/score/bits"
import { ScoreLayer } from "@/components/score/score-sheet"
import { openScore } from "@/components/score/ui"
import { idLookups } from "@/lib/data/app"
import {
  RADAR_LAST_MONTH,
  type SignalSetting,
  interventions,
  scoreProfiles,
  signalSettings,
} from "@/lib/data/score"
import {
  ACTIONS,
  DRIVERS,
  type HomeRow,
  type ScoreView,
  allViews,
  homesOf,
  landlordsOf,
  openHomeCase,
  outcomeOf,
  takeAction,
  whatWorks,
} from "@/lib/living-score"
import { refresh } from "@/lib/store"
import { cn } from "@/lib/utils"

const atRisk = (v: ScoreView) =>
  v.risk.level === "high" || v.risk.level === "medium"

/* ------------------------------------------------------------- queue */

function Queue({ views }: { views: ScoreView[] }) {
  const [filter, setFilter] = useState("risk")
  const [q, setQ] = useState("")
  const [picked, setPicked] = useState<string[]>([])
  const confirm = useConfirm()
  const by = useActor()
  const guard = useGuard()
  const list = views
    .filter((v) =>
      filter === "risk"
        ? atRisk(v)
        : filter === "high"
          ? v.risk.level === "high"
          : filter === "watch"
            ? v.p.watch
            : filter === "hand"
              ? v.signals.some((s) => s.handledBy)
              : v.risk.level === "watch"
    )
    .filter(
      (v) =>
        !q ||
        `${v.p.name} ${v.p.lid} ${v.p.home} ${v.p.landlord}`
          .toLowerCase()
          .includes(q.toLowerCase())
    )
    .sort((a, b) => b.risk.value - a.risk.value || a.score - b.score)
  const selected = list.filter((v) => picked.includes(v.p.uid))
  const remind = async () => {
    const ok = await confirm({
      title: `Send a rent reminder to ${selected.length} ${selected.length === 1 ? "person" : "people"}?`,
      description:
        "Each gets a push notification and an SMS with their due date and how to pay.",
      confirmLabel: "Send reminders",
      icon: BellRingIcon,
    })
    if (!ok) return
    for (const v of selected) takeAction(v.p, "remind", { by })
    setPicked([])
    toast(`Reminders sent to ${selected.length}`, BellRingIcon)
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FilterChips
          value={filter}
          onChange={(f) => {
            setFilter(f)
            setPicked([])
          }}
          items={[
            ["risk", "At risk", views.filter(atRisk).length],
            [
              "high",
              "High",
              views.filter((v) => v.risk.level === "high").length,
            ],
            [
              "low",
              "Early signs",
              views.filter((v) => v.risk.level === "watch" && v.signals.length)
                .length,
            ],
            [
              "hand",
              "In hand",
              views.filter((v) => v.signals.some((s) => s.handledBy)).length,
            ],
            ["watch", "Watch list", views.filter((v) => v.p.watch).length],
          ]}
        />
        <SearchField
          value={q}
          onChange={setQ}
          placeholder="Find a person"
          hotkey="/"
        />
      </div>
      <Card flush>
        {list.length === 0 ? (
          <EmptyState
            icon={TargetIcon}
            title="No one here"
            text={
              filter === "watch"
                ? "Add people from their ⋯ menu."
                : "Nobody matches right now."
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <colgroup>
                <col className="w-10" />
                <col />
                <col className="w-[120px]" />
                <col className="w-[130px]" />
                <col />
                <col className="w-[220px]" />
                <col className="w-12" />
              </colgroup>
              <TableHeader>
                <TableRow>
                  <TableHead>
                    <Checkbox
                      aria-label="Select all"
                      checked={
                        selected.length === list.length && list.length > 0
                      }
                      onCheckedChange={(c) =>
                        setPicked(c ? list.map((v) => v.p.uid) : [])
                      }
                    />
                  </TableHead>
                  <TableHead>Person</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Risk</TableHead>
                  <TableHead>Signals</TableHead>
                  <TableHead>Next step</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((v) => {
                  const next = v.signals.find((s) => !s.handledBy)?.plays[0]
                  return (
                    <TableRow
                      key={v.p.uid}
                      className="group cursor-pointer"
                      onClick={() => openScore(v.p.uid)}
                    >
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          aria-label={`Select ${v.p.name}`}
                          checked={picked.includes(v.p.uid)}
                          onCheckedChange={(c) =>
                            setPicked((all) =>
                              c
                                ? [...all, v.p.uid]
                                : all.filter((x) => x !== v.p.uid)
                            )
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Avatar name={v.p.name} photo={v.p.photo} size={30} />
                          <span className="grid min-w-0 leading-tight">
                            <span className="truncate font-medium">
                              {v.p.name}
                            </span>
                            <span className="truncate text-[12px] text-muted-foreground">
                              {v.p.home}
                            </span>
                          </span>
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="flex items-center gap-2">
                          <ScoreMark score={v.score} size={30} />
                          <Delta value={v.change} />
                        </span>
                      </TableCell>
                      <TableCell>
                        <RiskChip level={v.risk.level} />
                      </TableCell>
                      <TableCell>
                        <SignalChips signals={v.signals} />
                      </TableCell>
                      <TableCell>
                        {next ? (
                          <ActionButton
                            uid={v.p.uid}
                            action={next}
                            variant="soft"
                          />
                        ) : v.signals.length ? (
                          <span className="text-[12.5px] text-muted-foreground">
                            In hand
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-right">
                        <RowMenu uid={v.p.uid} />
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
      <BulkBar count={selected.length} onClear={() => setPicked([])}>
        <BulkAction onClick={guard(remind)}>Send rent reminder</BulkAction>
        <BulkAction
          onClick={guard(() => {
            const fresh = selected.filter((v) => !v.p.watch)
            for (const v of fresh) takeAction(v.p, "watch", { by })
            setPicked([])
            toast(`${fresh.length} added to the watch list`, EyeIcon)
          })}
        >
          Add to watch list
        </BulkAction>
      </BulkBar>
    </div>
  )
}

/* ----------------------------------------------------------- network */

function HomeCaseDialog({
  home,
  onClose,
}: {
  home: HomeRow | null
  onClose: () => void
}) {
  const [note, setNote] = useState("")
  const by = useActor()
  return (
    <Dialog
      open={!!home}
      onClose={onClose}
      title="Open a case for this home"
      description={
        home
          ? `${home.name} · ${home.slipping} of ${home.views.length} slipping. Trust & Safety follows it up in Cases.`
          : ""
      }
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            right="score_actions"
            disabled={!note.trim()}
            onClick={() => {
              const id = openHomeCase(home!, by, note)
              setNote("")
              onClose()
              toast(`${id} opened in Cases`, FlagIcon)
            }}
          >
            <FlagIcon />
            Open a case
          </Button>
        </>
      }
    >
      <Field label="Reason">
        <Textarea
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. bKash payments failing for everyone at this hostel since 20 Nov"
        />
      </Field>
    </Dialog>
  )
}

function NetworkTab({ views }: { views: ScoreView[] }) {
  const homes = homesOf(views).filter((h) => h.slipping > 0)
  const landlords = landlordsOf(views).filter(
    (l) => l.waiting.length || l.atRisk
  )
  const [caseFor, setCaseFor] = useState<HomeRow | null>(null)
  const confirm = useConfirm()
  const by = useActor()
  const flagged = scoreProfiles.filter((p) => p.flag)
  const chains = flagged
    .map((f) => ({
      f,
      invited: views.filter((v) => v.p.referredBy === f.uid),
    }))
    .filter((c) => c.invited.length)
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Card
        icon={HomeIcon}
        title="Homes"
        description="When several people in one home slip together, the cause is usually the home: a payment method, a landlord, a building problem"
        flush
      >
        <div className="overflow-x-auto">
          <Table>
            <colgroup>
              <col />
              <col className="w-[110px]" />
              <col className="w-[120px]" />
              <col className="w-[110px]" />
              <col className="w-[150px]" />
            </colgroup>
            <TableHeader>
              <TableRow>
                <TableHead>Home</TableHead>
                <TableHead>Slipping</TableHead>
                <TableHead>Average score</TableHead>
                <TableHead>This month</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {homes.slice(0, 8).map((h) => (
                <TableRow key={h.homeId}>
                  <TableCell>
                    <span className="grid leading-tight">
                      <span className="font-medium">{h.name}</span>
                      <span className="text-[12px] text-muted-foreground">
                        {h.kind} · {h.landlord}
                        {h.note ? ` · ${h.note}` : ""}
                      </span>
                    </span>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    <span
                      className={cn(
                        h.slipping >= 3 && "font-semibold text-destructive"
                      )}
                    >
                      {h.slipping}
                    </span>{" "}
                    <span className="text-muted-foreground">
                      of {h.views.length}
                    </span>
                  </TableCell>
                  <TableCell className="tabular-nums">{h.average}</TableCell>
                  <TableCell>
                    <Delta value={h.change} />
                  </TableCell>
                  <TableCell className="text-right">
                    {h.slipping >= 2 && (
                      <Button
                        size="xs"
                        variant="outline"
                        right="score_actions"
                        onClick={() => setCaseFor(h)}
                      >
                        <FlagIcon />
                        Open a case
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
      <Card
        icon={UsersIcon}
        title="Landlords"
        description="Payments only count once the landlord confirms them (R0.13), so a quiet landlord holds every tenant's score still"
        flush
      >
        <div className="overflow-x-auto">
          <Table>
            <colgroup>
              <col />
              <col className="w-[100px]" />
              <col className="w-[200px]" />
              <col className="w-[110px]" />
              <col className="w-[190px]" />
            </colgroup>
            <TableHeader>
              <TableRow>
                <TableHead>Landlord</TableHead>
                <TableHead>Tenants</TableHead>
                <TableHead>Waiting to be confirmed</TableHead>
                <TableHead>At risk</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {landlords.map((l) => {
                const unasked = l.waiting.filter(
                  (v) => !v.signals.find((s) => s.kind === "silent")?.handledBy
                )
                return (
                  <TableRow key={l.name}>
                    <TableCell className="font-medium">{l.name}</TableCell>
                    <TableCell className="tabular-nums">
                      {l.views.length}
                    </TableCell>
                    <TableCell>
                      {l.waiting.length ? (
                        <span className="tabular-nums">
                          {l.waiting.length} · oldest{" "}
                          <span
                            className={cn(
                              l.oldest >= 10 && "font-semibold text-destructive"
                            )}
                          >
                            {l.oldest} days
                          </span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">None</span>
                      )}
                    </TableCell>
                    <TableCell className="tabular-nums">{l.atRisk}</TableCell>
                    <TableCell className="text-right">
                      {unasked.length > 0 && (
                        <Button
                          size="xs"
                          variant="outline"
                          right="score_actions"
                          onClick={async () => {
                            const ok = await confirm({
                              title: `Ask ${l.name} to confirm ${unasked.length} payment${unasked.length === 1 ? "" : "s"}?`,
                              description: `${l.name} gets a push notification and an SMS listing ${unasked.map((v) => v.p.name.split(" ")[0]).join(", ")}.`,
                              confirmLabel: "Send",
                            })
                            if (!ok) return
                            for (const v of unasked)
                              takeAction(v.p, "ask_landlord", { by })
                            toast(`Sent to ${l.name}`, BellRingIcon)
                          }}
                        >
                          <BellRingIcon />
                          Ask to confirm ({unasked.length})
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      </Card>
      {chains.length > 0 && (
        <Card
          icon={NetworkIcon}
          title="Invitation chains"
          description="People invited by an account that is suspended or under investigation"
        >
          <div className="grid gap-3">
            {chains.map(({ f, invited }) => (
              <div key={f.uid} className="grid gap-2 rounded-xl border p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{f.name}</span>
                  <Badge tone="danger">{f.flag!.detail}</Badge>
                </div>
                <div className="flex flex-wrap gap-2">
                  {invited.map((v) => (
                    <button
                      key={v.p.uid}
                      type="button"
                      onClick={() => openScore(v.p.uid)}
                      className="flex items-center gap-2 rounded-lg border bg-card px-2 py-1 text-[13px] hover:bg-muted/50"
                    >
                      <ScoreMark score={v.score} size={24} />
                      {v.p.name}
                      {v.p.watch && (
                        <EyeIcon className="size-3.5 text-muted-foreground" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
      <HomeCaseDialog home={caseFor} onClose={() => setCaseFor(null)} />
    </div>
  )
}

/* --------------------------------------------------------- integrity */

function IntegrityTab({ views }: { views: ScoreView[] }) {
  const by = useActor()
  const confirm = useConfirm()
  const flagged = views.filter((v) => v.p.integrity)
  const sources = [...new Set(flagged.map((v) => v.p.integrity!.from))].map(
    (from) => {
      const people = flagged.filter((v) => v.p.integrity!.from === from)
      return {
        from,
        people,
        detail: people[0].p.integrity!.detail,
        open: people.filter((v) =>
          v.p.events.some((e) => e.suspect && !e.frozen && !e.removed)
        ),
        lookups: idLookups.find((l) => l.landlord === from && l.flagged),
      }
    }
  )
  const contested = views.filter((v) =>
    v.signals.some((s) => s.kind === "contested")
  )
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Card
        icon={ShieldAlertIcon}
        title="Recommendations in question"
        description="Points that may not be earned make every score look less reliable to the landlords who read them"
      >
        {sources.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">Nothing flagged.</p>
        ) : (
          <div className="grid gap-3">
            {sources.map((s) => (
              <div key={s.from} className="grid gap-2.5 rounded-xl border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="grid gap-0.5">
                    <span className="font-medium">{s.from}</span>
                    <span className="text-[13px] text-muted-foreground">
                      {s.detail}
                    </span>
                    {s.lookups && (
                      <span className="text-[12.5px] text-warning">
                        Also on ID lookups: {s.lookups.why.toLowerCase()}
                      </span>
                    )}
                  </span>
                  {s.open.length > 0 ? (
                    <Button
                      size="sm"
                      variant="outline"
                      right="score_actions"
                      onClick={async () => {
                        const ok = await confirm({
                          title: `Freeze points from ${s.from}?`,
                          description: `${s.open.length} ${s.open.length === 1 ? "person's" : "people's"} recommendation points stop counting until the review ends. They're told a review is under way.`,
                          confirmLabel: "Freeze points",
                          tone: "warning",
                          icon: SnowflakeIcon,
                        })
                        if (!ok) return
                        for (const v of s.open)
                          takeAction(v.p, "freeze", {
                            by,
                            note: `Recommendations from ${s.from} under review`,
                          })
                        toast(`Points from ${s.from} frozen`, SnowflakeIcon)
                      }}
                    >
                      <SnowflakeIcon />
                      Freeze points ({s.open.length})
                    </Button>
                  ) : (
                    <Badge tone="neutral">Frozen for review</Badge>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {s.people.map((v) => (
                    <button
                      key={v.p.uid}
                      type="button"
                      onClick={() => openScore(v.p.uid)}
                      className="flex items-center gap-2 rounded-lg border bg-card px-2 py-1 text-[13px] hover:bg-muted/50"
                    >
                      <ScoreMark score={v.score} size={24} />
                      {v.p.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      <Card
        icon={FlagIcon}
        title="Contested entries"
        description="Tenants dispute these entries and they still count. Staff can remove a wrong one after review (R0.10)"
        flush
      >
        {contested.length === 0 ? (
          <p className="px-4 py-3 text-[13px] text-muted-foreground">
            None open.
          </p>
        ) : (
          <div className="divide-y">
            {contested.map((v) => {
              const s = v.signals.find((x) => x.kind === "contested")!
              return (
                <div
                  key={v.p.uid}
                  className="flex flex-wrap items-center gap-3 px-4 py-3"
                >
                  <Avatar name={v.p.name} photo={v.p.photo} size={30} />
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <button
                      type="button"
                      className="w-fit font-medium hover:underline"
                      onClick={() => openScore(v.p.uid)}
                    >
                      {v.p.name}
                    </button>
                    <span className="text-[13px] text-muted-foreground">
                      {s.detail}
                    </span>
                  </span>
                  {s.handledBy ? (
                    <Badge tone="violet">Penalties held</Badge>
                  ) : null}
                  <ActionButton uid={v.p.uid} action="review" variant="soft" />
                </div>
              )
            })}
          </div>
        )}
      </Card>
    </div>
  )
}

/* ----------------------------------------------------------- actions */

function ActionsTab() {
  const works = whatWorks()
  const active = interventions.filter((i) => i.status === "Active")
  const past = interventions.filter((i) => i.status !== "Active").slice(0, 25)
  const nameOf = (uid: string) =>
    scoreProfiles.find((p) => p.uid === uid)?.name ?? uid
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Card
        icon={TargetIcon}
        title="What works"
        description="Share of people back on track within 30 days of each action"
        flush
      >
        <div className="divide-y">
          {works.map((w) => {
            const Icon = ACTION_ICON[w.action]
            return (
              <div
                key={w.action}
                className="flex items-center gap-3 px-4 py-2.5 text-[13.5px]"
              >
                <Icon className="size-4 shrink-0 text-muted-foreground" />
                <span className="flex-1">{ACTIONS[w.action].label}</span>
                <span className="hidden text-[12.5px] text-muted-foreground tabular-nums sm:inline">
                  {w.recovered} of {w.used}
                </span>
                <Progress
                  value={w.rate * 100}
                  tone={
                    w.rate >= 0.7
                      ? "success"
                      : w.rate >= 0.5
                        ? "primary"
                        : "warning"
                  }
                  className="w-24 sm:w-32"
                />
                <span className="w-10 text-right font-semibold tabular-nums">
                  {Math.round(w.rate * 100)}%
                </span>
              </div>
            )
          })}
        </div>
      </Card>
      <Card
        icon={HistoryIcon}
        title="Running now"
        description={`${active.length} active`}
        flush
      >
        {active.length === 0 ? (
          <p className="px-4 py-3 text-[13px] text-muted-foreground">
            Nothing running.
          </p>
        ) : (
          <ActionRows list={active} nameOf={nameOf} />
        )}
      </Card>
      <Card icon={HistoryIcon} title="Earlier" flush>
        <ActionRows list={past} nameOf={nameOf} />
      </Card>
    </div>
  )
}

function ActionRows({
  list,
  nameOf,
}: {
  list: typeof interventions
  nameOf: (uid: string) => string
}) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <colgroup>
          <col />
          <col />
          <col className="w-[150px]" />
          <col className="w-[160px]" />
        </colgroup>
        <TableHeader>
          <TableRow>
            <TableHead>Action</TableHead>
            <TableHead>Person</TableHead>
            <TableHead>By</TableHead>
            <TableHead>Result</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {list.map((iv) => {
            const Icon = ACTION_ICON[iv.action]
            const o = outcomeOf(iv)
            return (
              <TableRow
                key={iv.id}
                className="cursor-pointer"
                onClick={() => openScore(iv.uid)}
              >
                <TableCell>
                  <span className="flex items-center gap-2">
                    <Icon className="size-4 text-muted-foreground" />
                    <span className="grid leading-tight">
                      <span className="font-medium">
                        {ACTIONS[iv.action].label}
                      </span>
                      <span className="text-[12px] text-muted-foreground">
                        {iv.when}
                        {iv.until ? ` · until ${iv.until}` : ""}
                        {iv.caseId ? ` · ${iv.caseId}` : ""}
                      </span>
                    </span>
                  </span>
                </TableCell>
                <TableCell>{nameOf(iv.uid)}</TableCell>
                <TableCell className="text-muted-foreground">{iv.by}</TableCell>
                <TableCell>
                  {iv.status === "Active" ? (
                    <span className="flex items-center gap-2">
                      {o.delta != null && <Delta value={o.delta} />}
                      <EndActionButton ivId={iv.id} />
                    </span>
                  ) : (
                    <Badge
                      tone={
                        o.label === "Recovered" || o.label === "Improving"
                          ? "success"
                          : o.label === "Still slipping"
                            ? "danger"
                            : "neutral"
                      }
                    >
                      {iv.status === "Ended" && !iv.outcome ? "Ended" : o.label}
                    </Badge>
                  )}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}

/* ------------------------------------------------------ signal rules */

function RulesTab({ views }: { views: ScoreView[] }) {
  const gate = useScoreGate()
  const groups = ["Score", "Rent", "Network", "Integrity"] as const
  const flagged = (id: string) =>
    views.filter((v) => v.signals.some((s) => s.kind === id)).length
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      {groups.map((g) => (
        <Card key={g} title={g} flush>
          <div className="divide-y">
            {signalSettings
              .filter((s) => s.group === g)
              .map((s) => (
                <RuleRow
                  key={s.id}
                  s={s}
                  count={flagged(s.id)}
                  locked={gate?.kind === "disabled"}
                />
              ))}
          </div>
        </Card>
      ))}
    </div>
  )
}

function RuleRow({
  s,
  count,
  locked,
}: {
  s: SignalSetting
  count: number
  locked: boolean
}) {
  const [before, after] = s.rule.split("{t}")
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 px-4 py-3",
        !s.on && "opacity-60"
      )}
    >
      <span className="grid min-w-0 flex-1 gap-1">
        <span className="text-[13.5px] font-medium">{s.label}</span>
        <span className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted-foreground">
          {before}
          {after !== undefined && (
            <>
              <Input
                type="number"
                aria-label={`${s.label} threshold`}
                value={s.t}
                min={s.min}
                max={s.max}
                disabled={locked || !s.on}
                onChange={(e) => {
                  const n = Number(e.target.value)
                  if (
                    Number.isFinite(n) &&
                    n >= (s.min ?? 0) &&
                    n <= (s.max ?? 999)
                  ) {
                    s.t = n
                    refresh()
                  }
                }}
                className="h-7 w-16 px-2 text-center tabular-nums"
              />
              {s.unit}
              {after}
            </>
          )}
        </span>
      </span>
      <span className="text-[12.5px] text-muted-foreground tabular-nums">
        {s.on ? `${count} flagged now` : "Off"}
      </span>
      <Switch
        checked={s.on}
        label={`${s.label} on`}
        right="score_actions"
        onChange={(on) => {
          s.on = on
          refresh()
          toast(`${s.label} ${on ? "on" : "off"}`)
        }}
      />
    </div>
  )
}

/* -------------------------------------------------------------- page */

function DriverRadar({ views }: { views: ScoreView[] }) {
  const data = DRIVERS.map((d) => ({
    label: d.label,
    now: views.filter((v) => v.signals.some((s) => d.kinds.includes(s.kind)))
      .length,
    before: RADAR_LAST_MONTH[d.id] ?? 0,
  }))
  return (
    <div className="grid gap-2">
      <ChartContainer
        config={{
          now: { label: "Now", color: "var(--chart-1)" },
          before: { label: "30 days ago", color: "var(--chart-4)" },
        }}
        className="mx-auto aspect-auto h-[290px] w-full max-w-[460px]"
      >
        <RadarChart
          data={data}
          outerRadius="66%"
          margin={{ left: 24, right: 24 }}
        >
          <ChartTooltip content={<ChartTooltipContent />} />
          <PolarGrid stroke="var(--border)" />
          <PolarAngleAxis
            dataKey="label"
            tick={{ fontSize: 11.5, fill: "var(--muted-foreground)" }}
          />
          <Radar
            dataKey="before"
            stroke="var(--color-before)"
            fill="var(--color-before)"
            fillOpacity={0.12}
            strokeDasharray="4 3"
          />
          <Radar
            dataKey="now"
            stroke="var(--color-now)"
            fill="var(--color-now)"
            fillOpacity={0.25}
          />
        </RadarChart>
      </ChartContainer>
      <div className="flex justify-center gap-4 text-[12px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-chart-1" />
          People now
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-chart-4" />
          30 days ago
        </span>
      </div>
    </div>
  )
}

export function ScoreRadarPage() {
  const hq = useHQ()
  const [tab, setTab] = useState("queue")
  const views = allViews()
  const high = views.filter((v) => v.risk.level === "high")
  const medium = views.filter((v) => v.risk.level === "medium")
  const falling = views.filter((v) => v.change < 0)
  const inHand = views.filter((v) => v.signals.some((s) => s.handledBy))
  const homes = homesOf(views)
  const hotspots = homes.filter((h) => h.slipping >= 2).slice(0, 4)
  const flaggedIntegrity = views.filter((v) =>
    v.signals.some((s) => s.kind === "integrity" || s.kind === "contested")
  ).length
  return (
    <>
      <PageHeader
        title="Score radar"
        desc="Tenants whose Living Score is at risk, the signals behind it and what to do. Each score rests on other people: the landlord who confirms rent, the landlords who recommend, housemates and who invited them."
      >
        <Button variant="outline" onClick={() => hq?.nav.go("score-directory")}>
          <BookUserIcon />
          Score directory
        </Button>
      </PageHeader>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <InsightStats
          items={[
            {
              label: "High risk",
              value: high.length,
              share: `of ${views.length}`,
              highlight: true,
              tone: "danger",
            },
            { label: "Medium risk", value: medium.length },
            { label: "Score fell this month", value: falling.length },
            { label: "Being handled", value: inHand.length },
          ]}
        />
        <div
          className="grid gap-4"
          style={{
            gridTemplateColumns:
              "repeat(auto-fit, minmax(min(100%, 380px), 1fr))",
          }}
        >
          <Card
            icon={RadarIcon}
            title="What's driving risk"
            description="People touched by each signal"
          >
            <DriverRadar views={views} />
          </Card>
          <Card
            icon={HomeIcon}
            title="Where risk gathers"
            description="Homes where several people slip at once"
            flush
          >
            {hotspots.length === 0 ? (
              <p className="px-4 py-3 text-[13px] text-muted-foreground">
                No home has more than one person slipping.
              </p>
            ) : (
              <div className="divide-y">
                {hotspots.map((h) => (
                  <button
                    key={h.homeId}
                    type="button"
                    onClick={() => setTab("network")}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/40"
                  >
                    <span className="grid min-w-0 flex-1 gap-0.5">
                      <span className="truncate text-[13.5px] font-medium">
                        {h.name}
                      </span>
                      <span className="truncate text-[12.5px] text-muted-foreground">
                        {h.note ?? `${h.kind} · ${h.landlord}`}
                      </span>
                    </span>
                    <span className="flex -space-x-1.5">
                      {h.views
                        .filter((v) => v.slipping)
                        .slice(0, 4)
                        .map((v) => (
                          <Avatar
                            key={v.p.uid}
                            name={v.p.name}
                            photo={v.p.photo}
                            size={24}
                            ring
                          />
                        ))}
                    </span>
                    <span className="w-20 text-right text-[13px] tabular-nums">
                      <span className="font-semibold text-destructive">
                        {h.slipping}
                      </span>
                      <span className="text-muted-foreground">
                        {" "}
                        of {h.views.length}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            {
              value: "queue",
              label: "Needs action",
              icon: TargetIcon,
              count: high.length + medium.length,
            },
            { value: "network", label: "Network", icon: NetworkIcon },
            {
              value: "integrity",
              label: "Integrity",
              icon: ShieldAlertIcon,
              count: flaggedIntegrity || null,
            },
            { value: "actions", label: "Actions taken", icon: HistoryIcon },
            { value: "rules", label: "Signal rules", icon: SettingsIcon },
          ]}
        />
        {tab === "queue" && <Queue views={views} />}
        {tab === "network" && <NetworkTab views={views} />}
        {tab === "integrity" && <IntegrityTab views={views} />}
        {tab === "actions" && <ActionsTab />}
        {tab === "rules" && <RulesTab views={views} />}
      </div>
      <ScoreLayer />
    </>
  )
}
