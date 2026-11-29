"use client"

import { useState } from "react"
import { ActionButton } from "@/components/hq/gate"
import {
  CheckIcon,
  CircleCheckIcon,
  ClipboardListIcon,
  EyeIcon,
  FlameIcon,
  ImageIcon,
  ImagesIcon,
  ReceiptIcon,
  TriangleAlertIcon,
  Undo2Icon,
  XIcon,
} from "lucide-react"
import { FreshnessCard } from "@/components/pages/landlords-page"
import {
  PhotoReview,
  galleryOf,
  missingShots,
  photoSummary,
  toReview,
} from "@/components/listings/photo-review"
import { useConfirm } from "@/components/kit/confirm"
import { PageHeader } from "@/components/shared/page-header"
import { Badge } from "@/components/hq/badge"
import { Button } from "@/components/hq/button"
import { Card } from "@/components/hq/card"
import { EmptyState } from "@/components/hq/empty-state"
import { Input } from "@/components/hq/input"
import { toast } from "@/components/hq/toast"
import { getHostel, getUser, listingReviews } from "@/lib/data/core"
import { logAudit, refresh } from "@/lib/store"
import { cn } from "@/lib/utils"

export function ListingsPage({ nav }: { nav?: any }) {
  const [a, e] = useState({})
  const [viewing, setViewing] = useState<{
    listing: any
    start: number
  } | null>(null)
  const confirm = useConfirm()
  const r = listingReviews.filter((n) => !n.done)
  const i: any[] = [
    ["photos", "Real photos, no stock images", ImageIcon],
    ["prices", "Prices within 15% of the area", ReceiptIcon],
    ["rules", "House rules are fair", ClipboardListIcon],
    ["fire", "Fire exit and extinguisher shown", FlameIcon],
  ]
  const o = (n?, l?) => {
    n.done = l
    if (n.lab && window.MS) {
      window.MS.emit("listing.decided", {
        id: n.id,
        d: l,
        why: a[n.id] || "",
      })
    }
    if (n.hid && l === "approved") {
      const d = getHostel(n.hid)
      if (d.status === "pending") {
        d.status = "live"
      }
    }
    logAudit(
      l === "approved"
        ? "Approved listing"
        : l === "back"
          ? "Sent listing back"
          : "Rejected listing",
      n.title,
      a[n.id] || "\u2014"
    )
    refresh()
    toast(
      l === "approved"
        ? `${n.title} is live in the app`
        : "Owner is told what to fix"
    )
  }
  const photosDone = (n: any, flagged: any[]) => {
    setViewing(null)
    const s = photoSummary(n)
    const missing = missingShots(n)
    n.checks.photos = flagged.length === 0
    if (missing.some((m) => m.kind === "exit")) n.checks.fire = false
    const lines = [
      ...flagged.map(
        (p) =>
          `photo ${galleryOf(n).indexOf(p) + 1} (${p.caption}): ${p.reason.toLowerCase()}${p.note ? `, ${p.note}` : ""}`
      ),
      ...missing.map((m) => `add a photo of: ${m.label.toLowerCase()}`),
    ]
    if (lines.length) e({ ...a, [n.id]: `Photos: ${lines.join("; ")}` })
    logAudit(
      "Reviewed listing photos",
      n.title,
      `${s.checked - flagged.filter((p) => p.isNew).length} fine, ${flagged.length} flagged${missing.length ? `, missing ${missing.map((m) => m.label.toLowerCase()).join(", ")}` : ""}`
    )
    refresh()
    toast(
      flagged.length
        ? `${flagged.length} photo${flagged.length === 1 ? "" : "s"} flagged. The note to the owner lists them.`
        : `Photos checked: ${s.checked} of ${s.fresh}`,
      ImagesIcon
    )
  }
  const approve = async (n: any) => {
    const left = toReview(n).length
    if (left) {
      const ok = await confirm({
        title: `${left} photo${left === 1 ? " hasn't" : "s haven't"} been checked`,
        description: `${n.title} goes live in the app with every photo. Approve without looking at ${left === 1 ? "it" : "them"}?`,
        confirmLabel: "Approve anyway",
        tone: "warning",
        icon: ImagesIcon,
      })
      if (!ok) return
    }
    o(n, "approved")
  }
  return (
    <>
      <PageHeader
        title="Listing review"
        desc="New and changed listings from hostels and landlords wait here before they show in the MyStay ID app."
      >
        <Badge tone="primary">
          {r.length}
          {" waiting"}
        </Badge>
      </PageHeader>
      <div className="grid gap-4 xl:grid-cols-2">
        {r.map((n) => {
          const l = n.hid && getHostel(n.hid)
          const d = n.uid && getUser(n.uid)
          const u = i.filter((s) => !n.checks[s[0]])
          const gallery = galleryOf(n)
          const ps = photoSummary(n)
          return (
            <article
              className="flex flex-col overflow-hidden rounded-2xl border bg-card shadow-card sm:flex-row"
              key={n.id}
            >
              <button
                type="button"
                onClick={() => setViewing({ listing: n, start: 0 })}
                aria-label={`View all ${gallery.length} photos of ${n.title}`}
                className="group relative h-40 w-full shrink-0 overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:h-auto sm:w-44"
              >
                <img
                  src={gallery[0].src}
                  alt=""
                  className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
                />
                <span className="absolute inset-x-2 bottom-2 flex items-center gap-1">
                  {gallery.slice(1, 4).map((p) => (
                    <img
                      key={p.id}
                      src={p.src}
                      alt=""
                      className="size-8 rounded-md border-2 border-card object-cover shadow-card"
                    />
                  ))}
                  <span className="ml-auto flex items-center gap-1 rounded-md bg-card/90 px-1.5 py-0.5 text-[12px] font-medium text-foreground tabular-nums shadow-card">
                    <ImagesIcon className="size-3.5" />
                    {gallery.length}
                  </span>
                </span>
              </button>
              <div className="grid flex-1 gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="grid leading-tight">
                    <span className="text-[14.5px] font-semibold">
                      {n.title}
                    </span>
                    <span className="text-[12.5px] text-muted-foreground">
                      {l ? l.owner : d.name}
                      {" \xB7 "}
                      {n.when}
                    </span>
                  </div>
                  <Badge
                    tone={n.kind.startsWith("New") ? "primary" : "warning"}
                    dot={false}
                  >
                    {n.kind}
                  </Badge>
                </div>
                <p className="text-[13px]">{n.change}</p>
                <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                  <span className="text-muted-foreground tabular-nums">
                    {gallery.length} photo{gallery.length === 1 ? "" : "s"}
                    {ps.fresh === 0 ? (
                      " · unchanged"
                    ) : (
                      <>
                        {ps.fresh < gallery.length ? ` · ${ps.fresh} new` : ""}
                        {" · "}
                        <span
                          className={cn(
                            ps.checked === ps.fresh
                              ? "text-success"
                              : "text-foreground"
                          )}
                        >
                          {ps.checked} of {ps.fresh} checked
                        </span>
                      </>
                    )}
                    {ps.flagged.length > 0 && (
                      <span className="text-destructive">
                        {" · "}
                        {ps.flagged.length} flagged
                      </span>
                    )}
                  </span>
                  <Button
                    size="xs"
                    variant="soft"
                    right="approve_listing"
                    onClick={() =>
                      setViewing({
                        listing: n,
                        start: Math.max(
                          0,
                          gallery.findIndex((p) => p.isNew && !p.status)
                        ),
                      })
                    }
                  >
                    <ImagesIcon />
                    {ps.fresh === 0
                      ? "View photos"
                      : ps.checked
                        ? "Review photos"
                        : "Check photos"}
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {i.map(([s, m, f]) => (
                    <ActionButton
                      right="approve_listing"
                      onClick={() => {
                        n.checks[s] = !n.checks[s]
                        refresh()
                      }}
                      className={cn(
                        "flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-[12px]",
                        n.checks[s]
                          ? "text-foreground"
                          : "border-warning/40 bg-warning/[0.06] text-warning"
                      )}
                      key={s}
                    >
                      {n.checks[s] ? (
                        <CircleCheckIcon className="size-3.5 shrink-0 text-success" />
                      ) : (
                        <TriangleAlertIcon className="size-3.5 shrink-0" />
                      )}
                      {m}
                    </ActionButton>
                  ))}
                </div>
                {u.length > 0 && (
                  <Input
                    className="h-8"
                    placeholder={`Note to owner: ${u[0][1].toLowerCase()}`}
                    value={a[n.id] || ""}
                    onChange={(s) =>
                      e({
                        ...a,
                        [n.id]: s.target.value,
                      })
                    }
                  />
                )}
                <div className="flex flex-wrap justify-end gap-1.5">
                  {l && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => nav.hostel(l.id)}
                    >
                      <EyeIcon />
                      Hostel
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => o(n, "rejected")}
                  >
                    <XIcon />
                    Reject
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => o(n, "back")}
                  >
                    <Undo2Icon />
                    Send back
                  </Button>
                  <Button
                    size="sm"
                    disabled={u.length > 0}
                    onClick={() => approve(n)}
                  >
                    <CheckIcon />
                    Approve
                  </Button>
                </div>
              </div>
            </article>
          )
        })}
      </div>
      {!r.length && (
        <Card>
          <EmptyState
            icon={CircleCheckIcon}
            title="Nothing to review"
            text="New listings show here first."
          />
        </Card>
      )}
      <FreshnessCard />
      {viewing && (
        <PhotoReview
          listing={viewing.listing}
          start={viewing.start}
          onClose={() => setViewing(null)}
          onDone={(flagged) => photosDone(viewing.listing, flagged)}
        />
      )}
    </>
  )
}
