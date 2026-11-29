"use client"

import * as React from "react"
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  FlagIcon,
  SparklesIcon,
  TriangleAlertIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "lucide-react"

import { Kbd } from "@/components/kit/toolbar"
import { Badge } from "@/components/hq/badge"
import { Button } from "@/components/hq/button"
import { Dialog } from "@/components/hq/dialog"
import { Input } from "@/components/hq/input"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export type ListingPhoto = {
  id: string
  src: string
  caption: string
  kind: "room" | "kitchen" | "outside" | "exit"
  /** Added or changed in this submission (older ones were approved before). */
  isNew?: boolean
  /** What the automatic checks noticed. */
  hint?: string
  status?: "ok" | "flagged"
  reason?: string
  note?: string
}

/** The shots every listing needs before it can go live. */
export const REQUIRED_SHOTS: { kind: ListingPhoto["kind"]; label: string }[] = [
  { kind: "room", label: "A room" },
  { kind: "kitchen", label: "Kitchen or dining" },
  { kind: "outside", label: "Building outside" },
  { kind: "exit", label: "Exit route" },
]

export const FLAG_REASONS = [
  "Stock or found online",
  "Watermark or logo",
  "Blurry or too dark",
  "Doesn't show what the caption says",
  "Duplicate",
  "Shows people or private details",
  "Not this property",
]

/** A listing's photos; listings from the app prototype only have a cover. */
export function galleryOf(listing: any): ListingPhoto[] {
  if (!listing.gallery)
    listing.gallery = [
      {
        id: `${listing.id}-p1`,
        src: listing.photo,
        caption: "Cover photo",
        kind: "outside",
        isNew: true,
      },
    ]
  return listing.gallery
}

/** Photos that still need a look: new ones without a decision. */
export const toReview = (listing: any) =>
  galleryOf(listing).filter((p) => p.isNew && !p.status)

export const missingShots = (listing: any) =>
  REQUIRED_SHOTS.filter(
    (s) =>
      !galleryOf(listing).some(
        (p) => p.kind === s.kind && p.status !== "flagged"
      )
  )

export function photoSummary(listing: any) {
  const g = galleryOf(listing)
  const fresh = g.filter((p) => p.isNew)
  return {
    total: g.length,
    fresh: fresh.length,
    checked: fresh.filter((p) => p.status).length,
    flagged: g.filter((p) => p.status === "flagged"),
  }
}

/** Every photo of one listing, one at a time, with a decision on each. */
export function PhotoReview({
  listing,
  start = 0,
  onClose,
  onDone,
}: {
  listing: any
  start?: number
  onClose: () => void
  /** Called with the flagged photos when the reviewer finishes. */
  onDone: (flagged: ListingPhoto[]) => void
}) {
  const photos = galleryOf(listing)
  const [index, setIndex] = React.useState(start)
  const [zoom, setZoom] = React.useState(false)
  const [, bump] = React.useReducer((n: number) => n + 1, 0)
  const photo = photos[index]
  const last = photos.length - 1
  const go = React.useCallback(
    (to: number) => {
      setIndex(Math.max(0, Math.min(last, to)))
      setZoom(false)
    },
    [last]
  )
  const decide = React.useCallback(
    (status: "ok" | "flagged", reason?: string) => {
      photo.status = status
      photo.reason =
        status === "flagged"
          ? (reason ?? photo.reason ?? FLAG_REASONS[0])
          : undefined
      bump()
      if (status === "ok" && index < last) go(index + 1)
    },
    [photo, index, last, go]
  )
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (["INPUT", "TEXTAREA"].includes(t.tagName)) return
      if (e.key === "ArrowRight") go(index + 1)
      else if (e.key === "ArrowLeft") go(index - 1)
      else if (e.key.toLowerCase() === "y") decide("ok")
      else if (e.key.toLowerCase() === "f") decide("flagged")
      else if (e.key.toLowerCase() === "z") setZoom((z) => !z)
      else return
      e.preventDefault()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [index, go, decide])

  const s = photoSummary(listing)
  const missing = missingShots(listing)
  const finish = () => {
    onDone(photos.filter((p) => p.status === "flagged"))
  }
  return (
    <Dialog
      open
      onClose={onClose}
      width="max-w-[1080px]"
      title={`Photos · ${listing.title}`}
      description={`${photos.length} photos${s.fresh < photos.length ? `, ${s.fresh} new in this submission` : ""}. Check each one before you approve.`}
      footer={
        <>
          <span className="mr-auto flex items-center gap-2 self-center text-[12.5px] text-muted-foreground tabular-nums">
            {s.checked} of {s.fresh} checked
            {s.flagged.length > 0 && (
              <span className="text-destructive">
                · {s.flagged.length} flagged
              </span>
            )}
          </span>
          {s.checked < s.fresh && (
            <Button
              variant="outline"
              right="approve_listing"
              onClick={() => {
                for (const p of photos)
                  if (p.isNew && !p.status) p.status = "ok"
                bump()
              }}
            >
              Mark the rest fine
            </Button>
          )}
          <Button onClick={finish}>
            <CheckIcon />
            Done
          </Button>
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="grid min-w-0 gap-3">
          <div
            className={cn(
              "relative flex h-[min(60vh,520px)] items-center justify-center overflow-hidden rounded-xl bg-muted",
              zoom && "overflow-auto"
            )}
          >
            <img
              key={photo.id}
              src={photo.src}
              alt={photo.caption}
              onClick={() => setZoom((z) => !z)}
              className={cn(
                "cursor-zoom-in",
                zoom
                  ? "w-[180%] max-w-none cursor-zoom-out self-start"
                  : "max-h-full max-w-full object-contain"
              )}
            />
            <span className="absolute top-3 left-3 rounded-md bg-card/90 px-2 py-0.5 text-[12px] font-medium tabular-nums shadow-card">
              {index + 1} / {photos.length}
            </span>
            <div className="absolute top-3 right-3 flex gap-1.5">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="icon-sm"
                    variant="outline"
                    aria-label={zoom ? "Fit to frame" : "Zoom in"}
                    onClick={() => setZoom((z) => !z)}
                    className="bg-card/90"
                  >
                    {zoom ? <ZoomOutIcon /> : <ZoomInIcon />}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {zoom ? "Fit to frame" : "Zoom in"} <Kbd>Z</Kbd>
                </TooltipContent>
              </Tooltip>
            </div>
            {index > 0 && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="icon"
                    variant="outline"
                    aria-label="Previous photo"
                    onClick={() => go(index - 1)}
                    className="absolute top-1/2 left-3 -translate-y-1/2 rounded-full bg-card/90"
                  >
                    <ChevronLeftIcon />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  Previous <Kbd>←</Kbd>
                </TooltipContent>
              </Tooltip>
            )}
            {index < last && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="icon"
                    variant="outline"
                    aria-label="Next photo"
                    onClick={() => go(index + 1)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full bg-card/90"
                  >
                    <ChevronRightIcon />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  Next <Kbd>→</Kbd>
                </TooltipContent>
              </Tooltip>
            )}
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {photos.map((p, i) => (
              <button
                key={p.id}
                type="button"
                aria-label={`Photo ${i + 1}: ${p.caption}`}
                onClick={() => go(i)}
                className={cn(
                  "relative size-16 shrink-0 overflow-hidden rounded-lg border-2 outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                  i === index
                    ? "border-primary"
                    : "border-transparent opacity-80 hover:opacity-100"
                )}
              >
                <img src={p.src} alt="" className="size-full object-cover" />
                {p.status && (
                  <span
                    className={cn(
                      "absolute right-0.5 bottom-0.5 grid size-4 place-items-center rounded-full text-background",
                      p.status === "ok" ? "bg-success" : "bg-destructive"
                    )}
                  >
                    {p.status === "ok" ? (
                      <CheckIcon className="size-3" />
                    ) : (
                      <FlagIcon className="size-2.5" />
                    )}
                  </span>
                )}
                {!p.isNew && !p.status && (
                  <span className="absolute inset-x-0 bottom-0 bg-card/85 text-center text-[10.5px] text-muted-foreground">
                    Before
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="grid content-start gap-4">
          <div className="grid gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[15px] font-semibold">{photo.caption}</span>
              {photo.isNew ? (
                <Badge tone="primary" dot={false}>
                  New
                </Badge>
              ) : (
                <Badge tone="neutral" dot={false}>
                  Approved before
                </Badge>
              )}
            </div>
            <span className="text-[12.5px] text-muted-foreground">
              Owner&rsquo;s caption · shows{" "}
              {REQUIRED_SHOTS.find(
                (r) => r.kind === photo.kind
              )?.label.toLowerCase()}
            </span>
            {photo.hint && (
              <div className="flex gap-2 rounded-lg border border-warning/40 bg-warning/[0.06] px-2.5 py-2 text-[12.5px] text-warning">
                <SparklesIcon className="mt-0.5 size-3.5 shrink-0" />
                <span>
                  <span className="font-medium">Auto check: </span>
                  {photo.hint}
                </span>
              </div>
            )}
          </div>

          <div className="grid gap-2">
            <div className="grid grid-cols-2 gap-1.5">
              <Button
                variant={photo.status === "ok" ? "default" : "outline"}
                right="approve_listing"
                onClick={() => decide("ok")}
                className={cn(
                  photo.status === "ok" && "bg-success hover:bg-success/90"
                )}
              >
                <CheckIcon />
                Looks fine
              </Button>
              <Button
                variant={photo.status === "flagged" ? "destructive" : "outline"}
                right="approve_listing"
                onClick={() => decide("flagged")}
              >
                <FlagIcon />
                Flag
              </Button>
            </div>
            <span className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
              <Kbd>Y</Kbd> fine <Kbd>F</Kbd> flag <Kbd>←</Kbd>
              <Kbd>→</Kbd> move
            </span>
            {photo.status === "flagged" && (
              <div className="grid gap-2 rounded-xl border p-2.5">
                <span className="text-[12.5px] font-medium">
                  What&rsquo;s wrong
                </span>
                <div className="flex flex-wrap gap-1">
                  {FLAG_REASONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => decide("flagged", r)}
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[12px] transition-colors",
                        photo.reason === r
                          ? "border-destructive/40 bg-destructive/10 text-destructive"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <Input
                  className="h-8"
                  placeholder="Note for the owner (optional)"
                  value={photo.note ?? ""}
                  onChange={(e) => {
                    photo.note = e.target.value
                    bump()
                  }}
                />
              </div>
            )}
          </div>

          <div className="grid gap-1.5">
            <span className="text-[12.5px] font-medium text-muted-foreground">
              Required shots
            </span>
            <div className="grid gap-1">
              {REQUIRED_SHOTS.map((r) => {
                const has = !missing.some((m) => m.kind === r.kind)
                return (
                  <span
                    key={r.kind}
                    className="flex items-center gap-2 text-[13px]"
                  >
                    {has ? (
                      <CircleCheckIcon className="size-3.5 text-success" />
                    ) : (
                      <TriangleAlertIcon className="size-3.5 text-warning" />
                    )}
                    <span className={cn(!has && "text-warning")}>
                      {r.label}
                      {!has && " · missing"}
                    </span>
                  </span>
                )
              })}
            </div>
          </div>

          <div className="grid gap-1.5">
            <span className="text-[12.5px] font-medium text-muted-foreground">
              Checked
            </span>
            <div className="flex flex-wrap gap-1">
              {photos.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Go to photo ${i + 1}`}
                  className="text-muted-foreground"
                >
                  {p.status === "ok" ? (
                    <CircleCheckIcon className="size-4 text-success" />
                  ) : p.status === "flagged" ? (
                    <FlagIcon className="size-4 text-destructive" />
                  ) : (
                    <CircleDashedIcon
                      className={cn("size-4", i === index && "text-primary")}
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Dialog>
  )
}
