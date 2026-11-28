"use client"

import * as React from "react"
import { EyeIcon, MoreHorizontalIcon, UserRoundIcon } from "lucide-react"

import { Segmented } from "@/components/kit/toolbar"
import { Button } from "@/components/hq/button"
import { Dialog } from "@/components/hq/dialog"
import { Field, Textarea } from "@/components/hq/input"
import { toast } from "@/components/hq/toast"
import { useAccess, useActionGate } from "@/components/shell/access-context"
import { ACTION_ICON } from "@/components/score/bits"
import {
  closeAction,
  openAction,
  openScore,
  useScoreUi,
} from "@/components/score/ui"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import type { ActionId } from "@/lib/data/score"
import { interventions, scoreProfiles } from "@/lib/data/score"
import {
  ACTIONS,
  activeFor,
  endAction,
  signalsOf,
  takeAction,
} from "@/lib/living-score"

/** The gate for score actions: page level, the “Act on Living Scores” right, View as. */
export const useScoreGate = () => useActionGate("Act on score", "score_actions")

/** Wraps a handler (bulk bars, plain buttons) so it respects the gate. */
export function useGuard() {
  const gate = useScoreGate()
  return (fn: () => void) => () => {
    if (gate) toast(gate.reason, EyeIcon)
    else fn()
  }
}

/** Who is acting, for the log. */
export const useActor = () => useAccess()?.me.name ?? "HQ"

/** Button that opens the dialog for one action. */
export function ActionButton({
  uid,
  action,
  size = "xs",
  variant = "outline",
  label,
}: {
  uid: string
  action: ActionId
  size?: "xs" | "sm"
  variant?: "outline" | "soft" | "default"
  label?: string
}) {
  const Icon = ACTION_ICON[action]
  return (
    <Button
      size={size}
      variant={variant}
      right="score_actions"
      onClick={(e) => {
        e.stopPropagation()
        openAction(uid, action)
      }}
    >
      <Icon />
      {label ?? ACTIONS[action].label}
    </Button>
  )
}

/** ⋯ menu on a row: open the profile, every suggested action, watch list. */
export function RowMenu({ uid }: { uid: string }) {
  const gate = useScoreGate()
  const by = useActor()
  const p = scoreProfiles.find((x) => x.uid === uid)!
  const plays = [...new Set(signalsOf(p).flatMap((s) => s.plays))]
  const run = (action: ActionId) => (e: Event) => {
    if (gate?.kind === "preview") {
      e.preventDefault()
      toast(gate.reason, EyeIcon)
      return
    }
    openAction(uid, action)
  }
  const watching = activeFor(uid).find((i) => i.action === "watch")
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={`More for ${p.name}`}
              onClick={(e) => e.stopPropagation()}
            >
              <MoreHorizontalIcon />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>More</TooltipContent>
      </Tooltip>
      <DropdownMenuContent
        align="end"
        className="min-w-[14rem]"
        onClick={(e) => e.stopPropagation()}
      >
        <DropdownMenuItem onSelect={() => openScore(uid)}>
          <UserRoundIcon />
          Open score profile
        </DropdownMenuItem>
        {plays.length > 0 && <DropdownMenuSeparator />}
        {plays.length > 0 && (
          <DropdownMenuLabel className="text-[12px] text-muted-foreground">
            Suggested
          </DropdownMenuLabel>
        )}
        {plays.map((a) => {
          const Icon = ACTION_ICON[a]
          return (
            <DropdownMenuItem
              key={a}
              disabled={gate?.kind === "disabled"}
              onSelect={run(a)}
            >
              <Icon />
              {ACTIONS[a].label}
            </DropdownMenuItem>
          )
        })}
        <DropdownMenuSeparator />
        {watching ? (
          <DropdownMenuItem
            disabled={gate?.kind === "disabled"}
            onSelect={(e) => {
              if (gate?.kind === "preview") return run("watch")(e)
              endAction(watching, by)
              toast(`${p.name} is off the watch list`)
            }}
          >
            <EyeIcon />
            Remove from watch list
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem
            disabled={gate?.kind === "disabled"}
            onSelect={run("watch")}
          >
            <EyeIcon />
            Add to watch list
          </DropdownMenuItem>
        )}
        {gate?.kind === "disabled" && (
          <p className="px-2 py-1.5 text-[12px] text-muted-foreground">
            {gate.reason}
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The confirm step for every score action. Mounted once by ScoreLayer. */
export function ActionDialog() {
  const { action: open } = useScoreUi()
  const p = open ? scoreProfiles.find((x) => x.uid === open.uid) : null
  if (!p || !open) return null
  return (
    <ActionDialogBody
      key={`${open.uid}-${open.action}`}
      p={p}
      def={ACTIONS[open.action]}
    />
  )
}

function ActionDialogBody({
  p,
  def,
}: {
  p: (typeof scoreProfiles)[number]
  def: (typeof ACTIONS)[ActionId]
}) {
  const by = useActor()
  const [note, setNote] = React.useState("")
  const [days, setDays] = React.useState<string>(
    def.days ? String(def.days[0]) : ""
  )
  const Icon = ACTION_ICON[def.id]
  const blocked = def.needsReason && !note.trim()
  const done = (msg: string, decision?: "remove" | "keep") => {
    takeAction(p, def.id, {
      by,
      note,
      days: days ? Number(days) : undefined,
      decision,
    })
    closeAction()
    toast(msg, Icon)
  }
  const contested = p.events.find((e) => e.contested)
  const first = p.name.split(" ")[0]
  return (
    <Dialog
      open
      onClose={closeAction}
      title={def.label}
      description={`${p.name} · ${def.desc}`}
      footer={
        def.id === "review" ? (
          <>
            <Button variant="outline" onClick={closeAction}>
              Cancel
            </Button>
            <Button
              variant="outline"
              right="score_actions"
              disabled={!note.trim()}
              onClick={() => done(`Entry kept. ${first} is told why.`, "keep")}
            >
              Keep entry
            </Button>
            <Button
              variant="destructive"
              right="score_actions"
              disabled={!note.trim()}
              onClick={() =>
                done(`Entry removed. ${first}'s score is updated.`, "remove")
              }
            >
              Remove entry
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" onClick={closeAction}>
              Cancel
            </Button>
            <Button
              right="score_actions"
              disabled={blocked}
              onClick={() =>
                done(
                  def.sends
                    ? `Sent to ${def.sends === "the tenant" ? first : def.sends}`
                    : def.id === "case"
                      ? "Case opened in Cases"
                      : def.id === "watch"
                        ? `${first} is on the watch list`
                        : `${def.label}: done`
                )
              }
            >
              <Icon />
              {def.sends ? "Send" : def.label}
            </Button>
          </>
        )
      }
    >
      {def.id === "review" && contested && (
        <div className="grid gap-1 rounded-xl border bg-surface p-3 text-[13px]">
          <span className="font-medium">{contested.note}</span>
          <span className="text-muted-foreground">
            {first} says: {contested.contested}
          </span>
        </div>
      )}
      {def.sends && (
        <p className="text-[13px] text-muted-foreground">
          {def.sends === "the landlord"
            ? `${p.landlord} gets a push notification and an SMS.`
            : def.sends === "a past landlord"
              ? "The landlord who rented to them before gets a push notification and an SMS."
              : `${first} gets a push notification and an SMS.`}
        </p>
      )}
      {def.days && (
        <Field label="For">
          <Segmented
            value={days}
            onChange={setDays}
            options={def.days.map((d) => ({
              value: String(d),
              label: `${d} days`,
            }))}
          />
        </Field>
      )}
      <Field
        label={
          def.needsReason || def.id === "review" ? "Reason" : "Note (optional)"
        }
      >
        <Textarea
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={
            def.id === "review"
              ? "What you checked and what it showed"
              : def.id === "hold"
                ? "e.g. Waiting for the landlord to confirm the October payment"
                : def.id === "freeze"
                  ? "e.g. Burst of recommendations from one landlord on one day"
                  : ""
          }
        />
      </Field>
    </Dialog>
  )
}

/** End button for an active action. */
export function EndActionButton({ ivId }: { ivId: string }) {
  const by = useActor()
  const iv = interventions.find((i) => i.id === ivId)
  if (!iv || iv.status !== "Active") return null
  const label =
    iv.action === "hold"
      ? "End hold"
      : iv.action === "freeze"
        ? "Unfreeze"
        : iv.action === "watch"
          ? "Stop watching"
          : iv.action === "grace"
            ? "End grace"
            : "Mark done"
  return (
    <Button
      size="xs"
      variant="outline"
      right="score_actions"
      onClick={(e) => {
        e.stopPropagation()
        endAction(iv, by, label === "Mark done")
        toast(label === "Mark done" ? "Marked done" : `${label}: done`)
      }}
    >
      {label}
    </Button>
  )
}
