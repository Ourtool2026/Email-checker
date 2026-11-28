"use client"

import { useState } from "react"
import {
  EyeIcon,
  GaugeIcon,
  ListChecksIcon,
  PauseIcon,
  PlayIcon,
  Trash2Icon,
} from "lucide-react"

import { useHQ } from "@/components/shell/hq-context"
import { PageHeader } from "@/components/shared/page-header"
import { Notice } from "@/components/shared/notice"
import { Badge } from "@/components/hq/badge"
import { Button } from "@/components/hq/button"
import { Card } from "@/components/hq/card"
import { Dialog } from "@/components/hq/dialog"
import { Field, Textarea } from "@/components/hq/input"
import { Progress } from "@/components/hq/progress"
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
import { idLookups, rules, scoreLedger } from "@/lib/data/app"
import { formatLivingId } from "@/lib/format"
import { formatRule } from "@/lib/app-config"
import { logAudit, refresh } from "@/lib/store"
import { cn } from "@/lib/utils"

function Ledger() {
  const [removing, setRemoving] = useState<any>(null)
  const [reason, setReason] = useState("")
  return (
    <>
      <Card
        icon={ListChecksIcon}
        title="Score events"
        description="Every point added or taken, as the app recorded it. Staff can remove a wrong entry after review; users can't edit or hide entries (R0.10)"
        flush
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Person</TableHead>
              <TableHead>Event</TableHead>
              <TableHead>Points</TableHead>
              <TableHead>When</TableHead>
              <TableHead>Source</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {scoreLedger.map((s) => (
              <TableRow key={s.id}>
                <TableCell>
                  <span className="grid leading-tight">
                    <span className="font-medium">{s.who}</span>
                    {s.lid && (
                      <span className="font-mono text-[12px] text-muted-foreground">
                        {formatLivingId(s.lid)}
                      </span>
                    )}
                  </span>
                </TableCell>
                <TableCell>
                  <span
                    className={
                      s.removed ? "text-muted-foreground line-through" : ""
                    }
                  >
                    {s.event}
                  </span>
                  {s.contested && !s.removed && (
                    <span className="block text-[12px] text-warning">
                      Contested: {s.contested}
                    </span>
                  )}
                </TableCell>
                <TableCell
                  className={cn(
                    "font-semibold tabular-nums",
                    s.points > 0
                      ? "text-success"
                      : s.points < 0
                        ? "text-destructive"
                        : "text-muted-foreground"
                  )}
                >
                  {s.points > 0 ? `+${s.points}` : s.points}
                </TableCell>
                <TableCell>{s.when}</TableCell>
                <TableCell>
                  {s.removed ? (
                    <Badge tone="danger">Removed by HQ</Badge>
                  ) : (
                    s.source
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {!s.removed && s.points !== 0 && (
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => setRemoving(s)}
                    >
                      <Trash2Icon />
                      Remove entry
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <Dialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        title="Remove score entry"
        description={
          removing
            ? `${removing.who}: “${removing.event}” (${removing.points > 0 ? "+" : ""}${removing.points}). The score is worked out again without it and the person is told.`
            : ""
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setRemoving(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={!reason.trim()}
              onClick={() => {
                removing.removed = true
                logAudit(
                  "Removed Living Score entry",
                  `${removing.who} · ${removing.event}`,
                  reason.trim()
                )
                setRemoving(null)
                setReason("")
                refresh()
                toast("Entry removed. The score is updated.")
              }}
            >
              Remove entry
            </Button>
          </>
        }
      >
        <Field label="Reason">
          <Textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Bank statement shows the payment arrived on the due day."
          />
        </Field>
      </Dialog>
    </>
  )
}

function Lookups() {
  const cap = rules.find((r) => r.id === "lookup_cap")!.live as number
  return (
    <Card
      icon={EyeIcon}
      title="Living ID lookups"
      description={`Verified landlords can look up ${cap} IDs a day; each lookup shows on the tenant's ID as “Viewed by” (R0.5)`}
      flush
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Landlord</TableHead>
            <TableHead>Today</TableHead>
            <TableHead>Last 7 days</TableHead>
            <TableHead>Status</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {idLookups.map((l) => (
            <TableRow key={l.landlord}>
              <TableCell className="font-medium">{l.landlord}</TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Progress
                    value={(l.today / cap) * 100}
                    tone={
                      l.today >= cap
                        ? "danger"
                        : l.today > cap * 0.7
                          ? "warning"
                          : "primary"
                    }
                    className="w-24"
                  />
                  <span className="tabular-nums">
                    {l.today} / {cap}
                  </span>
                </div>
              </TableCell>
              <TableCell className="tabular-nums">{l.week}</TableCell>
              <TableCell>
                {l.paused ? (
                  <Badge tone="danger">Lookups paused</Badge>
                ) : l.flagged ? (
                  <Badge tone="warning">{l.why}</Badge>
                ) : (
                  <Badge tone="success">Normal</Badge>
                )}
              </TableCell>
              <TableCell className="text-right">
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    l.paused = !l.paused
                    logAudit(
                      l.paused ? "Paused ID lookups" : "Resumed ID lookups",
                      l.landlord,
                      l.paused
                        ? (l.why ?? "Unusual lookup pattern")
                        : "Reviewed"
                    )
                    refresh()
                    toast(
                      l.paused
                        ? `${l.landlord} can't look up IDs until resumed`
                        : `${l.landlord} can look up IDs again`
                    )
                  }}
                >
                  {l.paused ? <PlayIcon /> : <PauseIcon />}
                  {l.paused ? "Resume lookups" : "Pause lookups"}
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  )
}

function ScoreRules() {
  const hq = useHQ()
  const scoreRules = rules.filter((r) => r.area === "Living Score")
  return (
    <div className="grid gap-4">
      <Notice>
        Scores stay between 0 and 100 (R0.11) and update only when an event is
        confirmed (R0.13). Landlords have no score in v1 (R0.14).
      </Notice>
      <Card
        icon={GaugeIcon}
        title="Points"
        description="Live values. Change them in Rules & limits, then publish."
        actions={
          <Button
            size="sm"
            variant="outline"
            onClick={() => hq?.nav.go("app-rules")}
          >
            Open Rules & limits
          </Button>
        }
        flush
      >
        <div className="divide-y">
          {scoreRules.map((r) => (
            <div
              key={r.id}
              className="flex items-center gap-3 px-4 py-2.5 text-[13.5px]"
            >
              <span className="w-14 rounded-md bg-muted py-0.5 text-center font-mono text-[11.5px] text-muted-foreground">
                {r.rule}
              </span>
              <span className="flex-1">{r.label}</span>
              <span className="font-semibold tabular-nums">
                {formatRule(r, r.live)}
              </span>
              {r.draft !== r.live && (
                <Badge tone="warning">Draft {formatRule(r, r.draft)}</Badge>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}

export function AppScorePage() {
  const [tab, setTab] = useState("ledger")
  return (
    <>
      <PageHeader
        title="Living Score"
        desc="How tenants' scores move, the entries behind them, and landlords' lookups of Living IDs."
      />
      <div className="mb-4">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            {
              value: "ledger",
              label: "Score events",
              icon: ListChecksIcon,
              count:
                scoreLedger.filter((s) => s.contested && !s.removed).length ||
                null,
            },
            {
              value: "lookups",
              label: "ID lookups",
              icon: EyeIcon,
              count:
                idLookups.filter((l) => l.flagged && !l.paused).length || null,
            },
            { value: "rules", label: "Points", icon: GaugeIcon },
          ]}
        />
      </div>
      {tab === "ledger" && <Ledger />}
      {tab === "lookups" && <Lookups />}
      {tab === "rules" && <ScoreRules />}
    </>
  )
}
