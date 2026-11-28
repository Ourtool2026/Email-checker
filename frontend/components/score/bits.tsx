"use client"

import * as React from "react"
import {
  BadgeCheckIcon,
  BellRingIcon,
  BriefcaseIcon,
  CalendarClockIcon,
  EyeIcon,
  FolderOpenIcon,
  HandshakeIcon,
  type LucideIcon,
  PauseCircleIcon,
  PhoneCallIcon,
  ScaleIcon,
  SnowflakeIcon,
} from "lucide-react"

import { Chip, type ChipTone } from "@/components/kit/chip"
import { ScoreRing } from "@/components/shared/score-ring"
import type { ActionId } from "@/lib/data/score"
import {
  RISK,
  type RiskLevel,
  type Severity,
  type Signal,
  bandOf,
} from "@/lib/living-score"
import { cn } from "@/lib/utils"

export const ACTION_ICON: Record<ActionId, LucideIcon> = {
  remind: BellRingIcon,
  grace: CalendarClockIcon,
  hold: PauseCircleIcon,
  ask_landlord: BadgeCheckIcon,
  ask_rec: HandshakeIcon,
  employer: BriefcaseIcon,
  review: ScaleIcon,
  freeze: SnowflakeIcon,
  case: FolderOpenIcon,
  call: PhoneCallIcon,
  watch: EyeIcon,
}

export const SEVERITY_TONE: Record<Severity, ChipTone> = {
  high: "danger",
  medium: "warning",
  low: "neutral",
}

const BAND_COLOR: Record<string, string> = {
  success: "var(--success)",
  primary: "var(--primary)",
  warning: "var(--warning)",
  neutral: "var(--muted-foreground)",
  danger: "var(--destructive)",
}

export const bandColor = (score: number) => BAND_COLOR[bandOf(score).tone]

export function BandChip({ score }: { score: number }) {
  const band = bandOf(score)
  return (
    <Chip tone={band.tone} glyph="dot">
      {band.label}
    </Chip>
  )
}

export function RiskChip({ level }: { level: RiskLevel }) {
  return (
    <Chip tone={RISK[level].tone} glyph="dot">
      {RISK[level].label}
    </Chip>
  )
}

/** Ring with the score, coloured by band. */
export function ScoreMark({
  score,
  size = 34,
}: {
  score: number
  size?: number
}) {
  return (
    <ScoreRing
      value={score}
      size={size}
      stroke={size > 40 ? 6 : 4}
      tone={bandColor(score)}
    />
  )
}

export function Delta({
  value,
  className,
}: {
  value: number
  className?: string
}) {
  return (
    <span
      className={cn(
        "text-[12.5px] font-medium tabular-nums",
        value > 0
          ? "text-success"
          : value < 0
            ? "text-destructive"
            : "text-muted-foreground",
        className
      )}
    >
      {value > 0 ? `+${value}` : value === 0 ? "±0" : value}
    </span>
  )
}

export function SignalChip({ signal }: { signal: Signal }) {
  return (
    <Chip
      tone={signal.handledBy ? "neutral" : SEVERITY_TONE[signal.severity]}
      glyph={signal.handledBy ? "done" : "dot"}
      className={cn(signal.handledBy && "opacity-70")}
    >
      {signal.title}
    </Chip>
  )
}

/** Signals as chips, the first `max` and a “+N”. */
export function SignalChips({
  signals,
  max = 2,
}: {
  signals: Signal[]
  max?: number
}) {
  if (!signals.length)
    return <span className="text-[12.5px] text-muted-foreground">None</span>
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-1">
      {signals.slice(0, max).map((s) => (
        <SignalChip key={s.kind} signal={s} />
      ))}
      {signals.length > max && (
        <span className="text-[12px] text-muted-foreground tabular-nums">
          +{signals.length - max}
        </span>
      )}
    </span>
  )
}
