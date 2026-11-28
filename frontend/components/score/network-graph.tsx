"use client"

import * as React from "react"

import { bandColor } from "@/components/score/bits"
import { openScore } from "@/components/score/ui"
import { type ScoreProfile, scoreProfiles } from "@/lib/data/score"
import { counts, metricsOf, scoreAt } from "@/lib/living-score"
import { cn } from "@/lib/utils"

export type Link = {
  id: string
  name: string
  /** A tenant on MyStay ID (has a score), or a landlord (no score, R0.14). */
  uid?: string
  role: string
  status: string
  state: "ok" | "warn" | "bad"
}

/** Everyone a score rests on, with how that link is doing. */
export function linksOf(p: ScoreProfile): Link[] {
  const out: Link[] = []
  out.push({
    id: "landlord",
    name: p.landlord,
    role: "Landlord · confirms rent",
    status:
      p.awaitingConfirm > 0
        ? `A payment has waited ${p.awaitingConfirm} days to be confirmed`
        : "Confirms on time",
    state:
      p.awaitingConfirm >= 10 ? "bad" : p.awaitingConfirm > 0 ? "warn" : "ok",
  })
  const recs = new Map<
    string,
    { yes: boolean; suspect: boolean; live: boolean }
  >()
  for (const e of p.events)
    if (e.kind === "rec_yes" || e.kind === "rec_no")
      recs.set(e.by, {
        yes: e.kind === "rec_yes",
        suspect: !!e.suspect,
        live: counts(e),
      })
  for (const [name, r] of recs)
    out.push({
      id: `rec-${name}`,
      name,
      role: r.yes ? "Recommended them" : "Said No",
      status: r.suspect
        ? r.live
          ? "Flagged: may be inflating scores"
          : "Points frozen for review"
        : r.yes
          ? "Points count"
          : "Shown on the record, no points",
      state: r.suspect ? "bad" : r.yes ? "ok" : "warn",
    })
  const inviter = scoreProfiles.find((o) => o.uid === p.referredBy)
  if (inviter)
    out.push({
      id: `inv-${inviter.uid}`,
      name: inviter.name,
      uid: inviter.uid,
      role: "Invited them",
      status: inviter.flag ? inviter.flag.detail : `Score ${scoreAt(inviter)}`,
      state: inviter.flag ? "bad" : "ok",
    })
  for (const o of scoreProfiles.filter((o) => o.referredBy === p.uid))
    out.push({
      id: `ref-${o.uid}`,
      name: o.name,
      uid: o.uid,
      role: "They invited",
      status: `Score ${scoreAt(o)}`,
      state: metricsOf(o).slipping ? "warn" : "ok",
    })
  for (const o of scoreProfiles
    .filter((o) => o.homeId === p.homeId && o.uid !== p.uid)
    .slice(0, 6)) {
    const slipping = metricsOf(o).slipping
    out.push({
      id: `mate-${o.uid}`,
      name: o.name,
      uid: o.uid,
      role: "Lives in the same home",
      status: slipping
        ? `Slipping · score ${scoreAt(o)}`
        : `Score ${scoreAt(o)}`,
      state: slipping ? "warn" : "ok",
    })
  }
  return out
}

const STATE_STROKE = {
  ok: "var(--border)",
  warn: "var(--warning)",
  bad: "var(--destructive)",
}

const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")

/** The person in the middle, everyone their score rests on around them. */
export function NetworkGraph({ p, links }: { p: ScoreProfile; links: Link[] }) {
  const W = 380
  const H = 300
  const cx = W / 2
  const cy = H / 2
  const R = 112
  const nodes = links.map((l, i) => {
    const a = -Math.PI / 2 + (i / Math.max(1, links.length)) * Math.PI * 2
    return { ...l, x: cx + Math.cos(a) * R * 1.28, y: cy + Math.sin(a) * R }
  })
  const score = scoreAt(p)
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label={`${p.name}'s network: ${links.length} links`}
    >
      {nodes.map((n) => (
        <line
          key={`l-${n.id}`}
          x1={cx}
          y1={cy}
          x2={n.x}
          y2={n.y}
          stroke={STATE_STROKE[n.state]}
          strokeWidth={n.state === "ok" ? 1.25 : 1.75}
          strokeDasharray={n.state === "ok" ? undefined : "4 3"}
        />
      ))}
      {nodes.map((n) => {
        const tenant = !!n.uid
        const s = tenant
          ? scoreAt(scoreProfiles.find((o) => o.uid === n.uid)!)
          : null
        return (
          <g
            key={n.id}
            className={cn(tenant && "cursor-pointer")}
            onClick={() => tenant && openScore(n.uid!)}
          >
            <title>{`${n.name} · ${n.role}${s != null ? ` · score ${s}` : ""}`}</title>
            {tenant ? (
              <circle
                cx={n.x}
                cy={n.y}
                r={15}
                fill="var(--card)"
                stroke={bandColor(s!)}
                strokeWidth={2}
              />
            ) : (
              <rect
                x={n.x - 15}
                y={n.y - 15}
                width={30}
                height={30}
                rx={8}
                fill="var(--surface)"
                stroke={
                  n.state === "ok" ? "var(--border)" : STATE_STROKE[n.state]
                }
                strokeWidth={1.5}
              />
            )}
            <text
              x={n.x}
              y={n.y + 4}
              textAnchor="middle"
              className="fill-foreground text-[10.5px] font-semibold"
            >
              {initials(n.name)}
            </text>
            <text
              x={n.x}
              y={n.y + 28}
              textAnchor="middle"
              className="fill-muted-foreground text-[10.5px]"
            >
              {n.name.split(" ")[0]}
            </text>
          </g>
        )
      })}
      <circle
        cx={cx}
        cy={cy}
        r={27}
        fill="var(--card)"
        stroke={bandColor(score)}
        strokeWidth={3}
      />
      <text
        x={cx}
        y={cy + 5}
        textAnchor="middle"
        className="fill-foreground text-[15px] font-semibold"
      >
        {score}
      </text>
    </svg>
  )
}
