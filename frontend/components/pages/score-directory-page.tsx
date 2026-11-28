"use client"

import { useState } from "react"
import {
  BellRingIcon,
  DownloadIcon,
  EyeIcon,
  RadarIcon,
  UsersIcon,
} from "lucide-react"

import { useHQ } from "@/components/shell/hq-context"
import { PageHeader } from "@/components/shared/page-header"
import { FilterChips } from "@/components/shared/filter-chips"
import { Sparkline } from "@/components/shared/sparkline"
import { StatLine } from "@/components/kit/stats"
import {
  BulkAction,
  BulkBar,
  SearchField,
  Segmented,
} from "@/components/kit/toolbar"
import { useConfirm } from "@/components/kit/confirm"
import { Avatar } from "@/components/hq/avatar"
import { Button } from "@/components/hq/button"
import { Card } from "@/components/hq/card"
import { EmptyState } from "@/components/hq/empty-state"
import { Select } from "@/components/hq/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/hq/table"
import { toast } from "@/components/hq/toast"
import { Checkbox } from "@/components/ui/checkbox"
import { RowMenu, useActor, useGuard } from "@/components/score/actions"
import {
  BandChip,
  Delta,
  ScoreMark,
  SignalChips,
  bandColor,
} from "@/components/score/bits"
import { ScoreLayer } from "@/components/score/score-sheet"
import { openScore } from "@/components/score/ui"
import {
  BANDS,
  type ScoreView,
  allViews,
  bandOf,
  takeAction,
} from "@/lib/living-score"
import { formatLivingId } from "@/lib/format"
import { cn } from "@/lib/utils"

const BAND_BG: Record<string, string> = {
  success: "bg-success",
  primary: "bg-primary",
  warning: "bg-warning",
  neutral: "bg-muted-foreground/50",
  danger: "bg-destructive",
}

const SORTS: Record<string, (a: ScoreView, b: ScoreView) => number> = {
  risk: (a, b) => b.risk.value - a.risk.value || a.score - b.score,
  low: (a, b) => a.score - b.score,
  high: (a, b) => b.score - a.score,
  drop: (a, b) => a.change - b.change,
  name: (a, b) => a.p.name.localeCompare(b.p.name),
}

function download(views: ScoreView[]) {
  const head = [
    "Name",
    "Living ID",
    "Score",
    "Band",
    "This month",
    "Home",
    "Landlord",
    "Risk",
    "Signals",
  ]
  const rows = views.map((v) => [
    v.p.name,
    formatLivingId(v.p.lid),
    v.score,
    v.band.label,
    v.change,
    v.p.home,
    v.p.landlord,
    v.risk.level,
    v.signals.map((s) => s.title).join("; "),
  ])
  const csv = [head, ...rows]
    .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
    .join("\n")
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }))
  const a = document.createElement("a")
  a.href = url
  a.download = "living-scores.csv"
  a.click()
  URL.revokeObjectURL(url)
}

function Distribution({
  views,
  band,
  onBand,
}: {
  views: ScoreView[]
  band: string
  onBand: (b: string) => void
}) {
  const sorted = [...views].map((v) => v.score).sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0
  const up = views.filter((v) => v.change > 0).length
  const down = views.filter((v) => v.change < 0).length
  return (
    <Card icon={UsersIcon} title="Scores across the network">
      <div className="grid gap-3">
        <div className="flex h-3 overflow-hidden rounded-full bg-track">
          {[...BANDS].reverse().map((b) => {
            const n = views.filter((v) => bandOf(v.score).id === b.id).length
            return n ? (
              <button
                key={b.id}
                type="button"
                aria-label={`${b.label}: ${n}`}
                title={`${b.label}: ${n}`}
                onClick={() => onBand(band === b.id ? "all" : b.id)}
                className={cn(
                  BAND_BG[b.tone],
                  "h-full transition-opacity",
                  band !== "all" && band !== b.id && "opacity-30"
                )}
                style={{ width: `${(n / views.length) * 100}%` }}
              />
            ) : null
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-muted-foreground">
            {[...BANDS].reverse().map((b) => (
              <span key={b.id} className="flex items-center gap-1.5">
                <span className={cn("size-2 rounded-full", BAND_BG[b.tone])} />
                {b.label} {b.min}+
              </span>
            ))}
          </div>
          <StatLine
            items={[
              { label: "Scored", value: views.length },
              { label: "Median", value: median },
              { label: "Up this month", value: up },
              { label: "Down", value: down },
            ]}
          />
        </div>
      </div>
    </Card>
  )
}

export function ScoreDirectoryPage() {
  const hq = useHQ()
  const confirm = useConfirm()
  const by = useActor()
  const guard = useGuard()
  const views = allViews()
  const [q, setQ] = useState("")
  const [band, setBand] = useState("all")
  const [trend, setTrend] = useState<string>("all")
  const [sort, setSort] = useState("risk")
  const [picked, setPicked] = useState<string[]>([])
  const list = views
    .filter((v) => band === "all" || v.band.id === band)
    .filter((v) =>
      trend === "falling"
        ? v.change < 0
        : trend === "rising"
          ? v.change > 0
          : trend === "signals"
            ? v.signals.length > 0
            : true
    )
    .filter(
      (v) =>
        !q ||
        `${v.p.name} ${v.p.lid} ${v.p.home} ${v.p.landlord} ${v.p.area}`
          .toLowerCase()
          .includes(q.toLowerCase().replace(/\s/g, "")) ||
        `${v.p.name} ${v.p.home} ${v.p.landlord}`
          .toLowerCase()
          .includes(q.toLowerCase())
    )
    .sort(SORTS[sort])
  const selected = list.filter((v) => picked.includes(v.p.uid))
  return (
    <>
      <PageHeader
        title="Score directory"
        desc="Every verified tenant's Living Score, band and trend. Open anyone to see what makes their score and who it rests on."
      >
        <Button variant="outline" onClick={() => download(list)}>
          <DownloadIcon />
          Export CSV
        </Button>
        <Button variant="outline" onClick={() => hq?.nav.go("score-radar")}>
          <RadarIcon />
          Score radar
        </Button>
      </PageHeader>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <Distribution views={views} band={band} onBand={setBand} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <FilterChips
              value={band}
              onChange={setBand}
              items={[
                ["all", "All", views.length],
                ...BANDS.map((b) => [
                  b.id,
                  b.label,
                  views.filter((v) => v.band.id === b.id).length,
                ]),
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              value={trend}
              onChange={setTrend}
              options={[
                { value: "all", label: "All" },
                { value: "falling", label: "Falling" },
                { value: "rising", label: "Rising" },
                { value: "signals", label: "With signals" },
              ]}
            />
            <Select
              aria-label="Sort"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="w-44"
            >
              <option value="risk">Most at risk</option>
              <option value="low">Lowest score</option>
              <option value="high">Highest score</option>
              <option value="drop">Biggest drop</option>
              <option value="name">Name</option>
            </Select>
            <SearchField
              value={q}
              onChange={setQ}
              placeholder="Name, Living ID, home"
              hotkey="/"
            />
          </div>
        </div>
        <Card flush>
          {list.length === 0 ? (
            <EmptyState
              icon={UsersIcon}
              title="No one matches"
              text="Try another band or search."
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <colgroup>
                  <col className="w-10" />
                  <col />
                  <col className="w-[96px]" />
                  <col className="w-[120px]" />
                  <col className="w-[150px]" />
                  <col />
                  <col className="w-[90px]" />
                  <col />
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
                    <TableHead>Band</TableHead>
                    <TableHead>This month</TableHead>
                    <TableHead>Home</TableHead>
                    <TableHead>Recs</TableHead>
                    <TableHead>Signals</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {list.map((v) => (
                    <TableRow
                      key={v.p.uid}
                      className="cursor-pointer"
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
                            <span className="flex items-center gap-1.5 truncate font-medium">
                              {v.p.name}
                              {v.p.watch && (
                                <EyeIcon
                                  aria-label="On the watch list"
                                  className="size-3.5 text-muted-foreground"
                                />
                              )}
                            </span>
                            <span className="font-mono text-[12px] text-muted-foreground">
                              {formatLivingId(v.p.lid)}
                            </span>
                          </span>
                        </span>
                      </TableCell>
                      <TableCell>
                        <ScoreMark score={v.score} size={30} />
                      </TableCell>
                      <TableCell>
                        <BandChip score={v.score} />
                      </TableCell>
                      <TableCell>
                        <span className="flex items-center gap-2">
                          <Delta value={v.change} className="w-7" />
                          <Sparkline
                            data={v.history}
                            color={bandColor(v.score)}
                            className="h-6 w-20"
                          />
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="grid min-w-0 leading-tight">
                          <span className="truncate">{v.p.home}</span>
                          <span className="truncate text-[12px] text-muted-foreground">
                            {v.p.landlord}
                          </span>
                        </span>
                      </TableCell>
                      <TableCell className="tabular-nums">{v.recs}</TableCell>
                      <TableCell>
                        <SignalChips signals={v.signals} max={1} />
                      </TableCell>
                      <TableCell className="text-right">
                        <RowMenu uid={v.p.uid} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
        <BulkBar count={selected.length} onClear={() => setPicked([])}>
          <BulkAction
            onClick={guard(async () => {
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
            })}
          >
            Send rent reminder
          </BulkAction>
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
          <BulkAction onClick={() => download(selected)}>Export</BulkAction>
        </BulkBar>
      </div>
      <ScoreLayer />
    </>
  )
}
