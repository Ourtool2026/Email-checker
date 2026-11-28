"use client"

import * as React from "react"
import {
  ActivityIcon,
  ExternalLinkIcon,
  ListChecksIcon,
  NetworkIcon,
  SparklesIcon,
} from "lucide-react"

import { Avatar } from "@/components/hq/avatar"
import { Badge } from "@/components/hq/badge"
import { Button } from "@/components/hq/button"
import { Sheet } from "@/components/hq/sheet"
import { UnderlineTabs } from "@/components/hq/tabs"
import { Sparkline } from "@/components/shared/sparkline"
import { useHQ } from "@/components/shell/hq-context"
import {
  ActionButton,
  ActionDialog,
  EndActionButton,
} from "@/components/score/actions"
import {
  ACTION_ICON,
  BandChip,
  Delta,
  RiskChip,
  SEVERITY_TONE,
  ScoreMark,
  bandColor,
} from "@/components/score/bits"
import { NetworkGraph, linksOf } from "@/components/score/network-graph"
import { openScore, useScoreUi } from "@/components/score/ui"
import {
  type ActionId,
  interventions,
  monthName,
  scoreProfiles,
} from "@/lib/data/score"
import {
  ACTIONS,
  breakdownOf,
  counts,
  eventPoints,
  outcomeOf,
  viewOf,
} from "@/lib/living-score"
import { formatLivingId } from "@/lib/format"
import { cn } from "@/lib/utils"

const SEVERITY_LABEL = { high: "High", medium: "Medium", low: "Low" }

function Section({
  title,
  children,
  aside,
}: {
  title: string
  children: React.ReactNode
  aside?: React.ReactNode
}) {
  return (
    <section className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[13px] font-semibold">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  )
}

function Overview({ v }: { v: ReturnType<typeof viewOf> }) {
  const { p } = v
  const rows = breakdownOf(p)
  return (
    <div className="grid gap-5">
      <Section title="Signals">
        {v.signals.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">
            Nothing to act on. {p.name.split(" ")[0]}&rsquo;s score is moving on
            its own.
          </p>
        ) : (
          <div className="grid gap-2">
            {v.signals.map((s) => (
              <div
                key={s.kind}
                className={cn(
                  "grid gap-2 rounded-xl border p-3",
                  !s.handledBy &&
                    s.severity === "high" &&
                    "border-destructive/30"
                )}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    tone={s.handledBy ? "neutral" : SEVERITY_TONE[s.severity]}
                  >
                    {SEVERITY_LABEL[s.severity]}
                  </Badge>
                  <span className="text-[13.5px] font-medium">{s.title}</span>
                </div>
                <p className="text-[13px] text-muted-foreground">{s.detail}</p>
                {s.handledBy ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface px-2.5 py-1.5 text-[12.5px]">
                    <span>
                      In hand: {ACTIONS[s.handledBy.action].label}
                      {s.handledBy.until
                        ? ` until ${s.handledBy.until}`
                        : ""} · {s.handledBy.by}
                    </span>
                    <EndActionButton ivId={s.handledBy.id} />
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {s.plays.map((a, i) => (
                      <ActionButton
                        key={a}
                        uid={p.uid}
                        action={a}
                        variant={i === 0 ? "soft" : "outline"}
                      />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Section>
      <Section
        title="Last 12 months"
        aside={
          <span className="text-[12.5px] text-muted-foreground">
            {monthName(11)} → {monthName(0)}
          </span>
        }
      >
        <div className="rounded-xl border px-3 py-2">
          <Sparkline
            data={v.history}
            color={bandColor(v.score)}
            className="h-16 w-full"
          />
        </div>
      </Section>
      <Section title="What makes the score">
        <div className="divide-y rounded-xl border text-[13px]">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center gap-3 px-3 py-2">
              <span className="flex-1">{r.label}</span>
              <span className="text-muted-foreground tabular-nums">
                {r.count}×
              </span>
              <span
                className={cn(
                  "w-12 text-right font-semibold tabular-nums",
                  r.points > 0
                    ? "text-success"
                    : r.points < 0
                      ? "text-destructive"
                      : "text-muted-foreground"
                )}
              >
                {r.points > 0 ? `+${r.points}` : r.points}
              </span>
            </div>
          ))}
          <div className="flex items-center gap-3 bg-surface px-3 py-2 font-semibold">
            <span className="flex-1">Score (0–100, R0.11)</span>
            <span className="w-12 text-right tabular-nums">{v.score}</span>
          </div>
        </div>
      </Section>
    </div>
  )
}

function Network({ v }: { v: ReturnType<typeof viewOf> }) {
  const links = linksOf(v.p)
  return (
    <div className="grid gap-4">
      <div className="rounded-xl border bg-surface/50 p-2">
        <NetworkGraph p={v.p} links={links} />
      </div>
      <div className="divide-y rounded-xl border">
        {links.map((l) => (
          <button
            key={l.id}
            type="button"
            disabled={!l.uid}
            onClick={() => l.uid && openScore(l.uid)}
            className="flex w-full items-center gap-3 px-3 py-2 text-left text-[13px] enabled:hover:bg-muted/50"
          >
            <span
              className={cn(
                "size-2 shrink-0 rounded-full",
                l.state === "ok"
                  ? "bg-success"
                  : l.state === "warn"
                    ? "bg-warning"
                    : "bg-destructive"
              )}
            />
            <span className="grid min-w-0 flex-1">
              <span className="font-medium">{l.name}</span>
              <span className="truncate text-[12.5px] text-muted-foreground">
                {l.role} · {l.status}
              </span>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

function History({ v }: { v: ReturnType<typeof viewOf> }) {
  const list = [...v.p.events].sort((a, b) => a.m - b.m)
  return (
    <div className="divide-y rounded-xl border text-[13px]">
      {list.map((e) => {
        const pts = eventPoints(e)
        const tag = e.removed
          ? "Removed by HQ"
          : e.frozen
            ? "Frozen"
            : e.pending
              ? "Held"
              : pts < 0 && e.m >= 24
                ? "Faded"
                : e.contested
                  ? "Contested"
                  : null
        return (
          <div key={e.id} className="flex items-center gap-3 px-3 py-2">
            <span className="w-16 shrink-0 text-muted-foreground">
              {monthName(e.m)}
            </span>
            <span className="grid min-w-0 flex-1">
              <span
                className={cn(
                  "truncate",
                  !counts(e) && "text-muted-foreground line-through"
                )}
              >
                {e.note}
              </span>
              <span className="text-[12px] text-muted-foreground">{e.by}</span>
            </span>
            {tag && (
              <Badge tone={tag === "Contested" ? "warning" : "neutral"}>
                {tag}
              </Badge>
            )}
            <span
              className={cn(
                "w-10 text-right font-semibold tabular-nums",
                !counts(e)
                  ? "text-muted-foreground"
                  : pts > 0
                    ? "text-success"
                    : pts < 0
                      ? "text-destructive"
                      : "text-muted-foreground"
              )}
            >
              {pts > 0 ? `+${pts}` : pts}
            </span>
          </div>
        )
      })}
    </div>
  )
}

const ALL: ActionId[] = [
  "remind",
  "grace",
  "hold",
  "ask_landlord",
  "ask_rec",
  "employer",
  "review",
  "freeze",
  "call",
  "case",
  "watch",
]

function Actions({ v }: { v: ReturnType<typeof viewOf> }) {
  const list = interventions.filter((i) => i.uid === v.p.uid)
  const available = ALL.filter(
    (a) =>
      (a !== "review" || v.p.events.some((e) => e.contested && counts(e))) &&
      (a !== "freeze" || v.p.events.some((e) => e.suspect && !e.frozen)) &&
      (a !== "employer" ||
        (v.p.kind === "job" &&
          !v.p.events.some((e) => e.kind === "employer"))) &&
      (a !== "watch" || !v.p.watch) &&
      (a !== "hold" || !v.p.hold) &&
      (a !== "grace" || !v.p.grace)
  )
  return (
    <div className="grid gap-5">
      <Section title="Take an action">
        <div className="flex flex-wrap gap-1.5">
          {available.map((a) => (
            <ActionButton key={a} uid={v.p.uid} action={a} />
          ))}
        </div>
      </Section>
      <Section title="What HQ has done">
        {list.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">No actions yet.</p>
        ) : (
          <div className="divide-y rounded-xl border text-[13px]">
            {list.map((iv) => {
              const Icon = ACTION_ICON[iv.action]
              const o = outcomeOf(iv)
              return (
                <div key={iv.id} className="flex items-center gap-3 px-3 py-2">
                  <Icon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="grid min-w-0 flex-1">
                    <span className="font-medium">
                      {ACTIONS[iv.action].label}
                      {iv.caseId ? ` · ${iv.caseId}` : ""}
                    </span>
                    <span className="truncate text-[12px] text-muted-foreground">
                      {iv.when} · {iv.by}
                      {iv.note ? ` · ${iv.note}` : ""}
                    </span>
                  </span>
                  {iv.status === "Active" ? (
                    <EndActionButton ivId={iv.id} />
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
                      {o.label}
                    </Badge>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </Section>
    </div>
  )
}

/** The score profile side panel and the action dialog. Mount once per score page. */
export function ScoreLayer() {
  const { sheet } = useScoreUi()
  const hq = useHQ()
  const [picked, setPicked] = React.useState({ uid: "", tab: "overview" })
  const tab = picked.uid === sheet ? picked.tab : "overview"
  const setTab = (next: string) => setPicked({ uid: sheet ?? "", tab: next })
  const p = sheet ? scoreProfiles.find((x) => x.uid === sheet) : null
  const v = p ? viewOf(p) : null
  const active = p
    ? interventions.filter((i) => i.uid === p.uid && i.status === "Active")
        .length
    : 0
  return (
    <>
      <Sheet
        open={!!v}
        onClose={() => openScore(null)}
        width="sm:max-w-[560px]"
        title={v ? `${v.p.name}'s Living Score` : "Living Score"}
      >
        {v && (
          <div className="flex h-full min-h-0 flex-col">
            <div className="grid gap-3 border-b px-5 pt-5 pb-4">
              <div className="flex items-start gap-3 pr-8">
                <Avatar name={v.p.name} photo={v.p.photo} size={44} />
                <div className="grid min-w-0 flex-1 gap-0.5">
                  <span className="truncate text-[16px] font-semibold">
                    {v.p.name}
                  </span>
                  <span className="truncate text-[12.5px] text-muted-foreground">
                    <span className="font-mono">{formatLivingId(v.p.lid)}</span>{" "}
                    · {v.p.home} · {v.p.landlord}
                  </span>
                </div>
                <ScoreMark score={v.score} size={52} />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <BandChip score={v.score} />
                <RiskChip level={v.risk.level} />
                <span className="text-[12.5px] text-muted-foreground">
                  This month <Delta value={v.change} />
                </span>
                {v.p.hold && (
                  <Badge tone="violet">
                    Penalties held to {v.p.hold.until}
                  </Badge>
                )}
                <Button
                  size="xs"
                  variant="ghost"
                  className="ml-auto"
                  onClick={() => {
                    openScore(null)
                    hq?.nav.user(v.p.uid)
                  }}
                >
                  <ExternalLinkIcon />
                  Open account
                </Button>
              </div>
            </div>
            <div className="px-5">
              <UnderlineTabs
                value={tab}
                onChange={setTab}
                items={[
                  {
                    value: "overview",
                    label: "Overview",
                    icon: SparklesIcon,
                    count: v.signals.filter((s) => !s.handledBy).length,
                  },
                  { value: "network", label: "Network", icon: NetworkIcon },
                  {
                    value: "history",
                    label: "Score history",
                    icon: ActivityIcon,
                  },
                  {
                    value: "actions",
                    label: "Actions",
                    icon: ListChecksIcon,
                    count: active,
                  },
                ]}
              />
            </div>
            <div className="min-h-0 flex-1 overflow-auto px-5 py-4">
              {tab === "overview" && <Overview v={v} />}
              {tab === "network" && <Network v={v} />}
              {tab === "history" && <History v={v} />}
              {tab === "actions" && <Actions v={v} />}
            </div>
          </div>
        )}
      </Sheet>
      <ActionDialog />
    </>
  )
}
