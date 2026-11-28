"use client"

import { useState } from "react"
import { HistoryIcon, RotateCcwIcon, SlidersHorizontalIcon } from "lucide-react"

import { PublishBar } from "@/components/app/publish-bar"
import { useActionGate } from "@/components/shell/access-context"
import { PageHeader } from "@/components/shared/page-header"
import { Notice } from "@/components/shared/notice"
import { SearchInput } from "@/components/shared/search-input"
import { Badge } from "@/components/hq/badge"
import { Card } from "@/components/hq/card"
import { Input } from "@/components/hq/input"
import { Switch } from "@/components/hq/switch"
import { Tabs } from "@/components/hq/tabs"
import { Tooltip } from "@/components/hq/tooltip"
import { RULE_AREAS, appConfig, rules, type RuleParam } from "@/lib/data/app"
import { formatRule } from "@/lib/app-config"
import { refresh } from "@/lib/store"
import { cn } from "@/lib/utils"

function RuleRow({ r }: { r: RuleParam }) {
  const gate = useActionGate(`Change ${r.label}`, "app_control")
  const locked = gate?.kind === "disabled"
  const changed = r.draft !== r.live
  const out =
    r.kind === "number" &&
    ((r.min != null && Number(r.draft) < r.min) ||
      (r.max != null && Number(r.draft) > r.max))
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3",
        changed && "bg-warning/[0.06]"
      )}
    >
      <span className="w-14 shrink-0 rounded-md bg-muted py-0.5 text-center font-mono text-[11.5px] text-muted-foreground">
        {r.rule}
      </span>
      <span className="grid min-w-0 flex-1 basis-[240px] leading-tight">
        <span className="text-[13.5px] font-medium">{r.label}</span>
        {r.hint && (
          <span className="text-[12px] text-muted-foreground">{r.hint}</span>
        )}
        {out && (
          <span className="text-[12px] text-destructive">
            Between {r.min} and {r.max} {r.unit}
          </span>
        )}
      </span>
      <span className="w-28 text-right text-[12px] text-muted-foreground tabular-nums">
        Live: {formatRule(r, r.live)}
      </span>
      <span className="flex w-[220px] items-center justify-end gap-2">
        {r.kind === "toggle" ? (
          <Switch
            checked={Boolean(r.draft)}
            label={r.label}
            right="app_control"
            onChange={(v) => {
              r.draft = v
              refresh()
            }}
          />
        ) : (
          <Tooltip label={locked ? gate.reason : `${r.min} to ${r.max}`}>
            <span className="flex items-center gap-1.5">
              {r.unit === "৳" && (
                <span className="text-[13px] text-muted-foreground">৳</span>
              )}
              <Input
                type="number"
                aria-label={r.label}
                disabled={locked}
                className={cn(
                  "h-8 w-[84px] text-right tabular-nums",
                  out && "border-destructive"
                )}
                value={String(r.draft)}
                onChange={(e) => {
                  r.draft = e.target.value === "" ? 0 : Number(e.target.value)
                  refresh()
                }}
              />
              {r.unit !== "৳" && (
                <span className="w-[92px] text-[12px] text-muted-foreground">
                  {r.unit}
                </span>
              )}
            </span>
          </Tooltip>
        )}
        <Tooltip label="Back to the live value">
          <button
            aria-label={`Reset ${r.label}`}
            disabled={!changed || locked}
            onClick={() => {
              r.draft = r.live
              refresh()
            }}
            className="rounded-md p-1 text-muted-foreground hover:text-foreground disabled:invisible"
          >
            <RotateCcwIcon className="size-3.5" />
          </button>
        </Tooltip>
      </span>
    </div>
  )
}

export function AppRulesPage() {
  const [area, setArea] = useState(RULE_AREAS[0])
  const [q, setQ] = useState("")
  const query = q.trim().toLowerCase()
  const shown = rules.filter((r) =>
    query
      ? (r.label + r.rule + r.area).toLowerCase().includes(query)
      : r.area === area
  )
  return (
    <>
      <PageHeader
        title="Rules & limits"
        desc="The numbers the app runs on: fees, limits, timers and Living Score points, each with its rule number from the app spec. Changes are drafts until you publish."
      >
        <PublishBar />
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="no-scrollbar max-w-full overflow-x-auto">
          <Tabs
            value={query ? "" : area}
            onChange={(v) => {
              setQ("")
              setArea(v)
            }}
            items={[
              ...RULE_AREAS.map((a) => ({
                value: a,
                label: a,
                count:
                  rules.filter((r) => r.area === a && r.draft !== r.live)
                    .length || null,
              })),
              { value: "history", label: "History", icon: HistoryIcon },
            ]}
          />
        </div>
        <SearchInput
          value={q}
          onChange={setQ}
          placeholder="Find a rule"
          className="ml-auto w-56"
        />
      </div>

      {area === "history" && !query ? (
        <Card icon={HistoryIcon} title="Published versions" flush>
          <div className="divide-y">
            {appConfig.history.map((h) => (
              <div key={h.version} className="flex gap-4 px-4 py-3">
                <Badge
                  tone={h.version === appConfig.version ? "success" : "neutral"}
                >
                  v{h.version}
                </Badge>
                <div className="grid min-w-0 flex-1 gap-1">
                  <span className="text-[12.5px] text-muted-foreground">
                    {h.when} · {h.by}
                  </span>
                  {h.changes.map((c) => (
                    <span key={c} className="text-[13px]">
                      {c}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : (
        <>
          {area === "Agreements" && !query && (
            <Notice tone="warning" className="mb-4">
              E-signing stays off until legal counsel confirms the signature
              wording (R6.7). Turn that on here, then switch on
              &ldquo;Agreements and e-signing&rdquo; in Features & screens.
            </Notice>
          )}
          <Card
            icon={SlidersHorizontalIcon}
            title={query ? `Rules matching “${q}”` : area}
            description={`${shown.length} rule${shown.length === 1 ? "" : "s"}`}
            flush
          >
            <div className="divide-y">
              {shown.map((r) => (
                <RuleRow key={r.id} r={r} />
              ))}
              {!shown.length && (
                <p className="px-4 py-8 text-center text-[13px] text-muted-foreground">
                  No rule matches.
                </p>
              )}
            </div>
          </Card>
        </>
      )}
    </>
  )
}
