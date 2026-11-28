"use client"

import { useState } from "react"
import {
  Building2Icon,
  CheckIcon,
  EyeOffIcon,
  FileCheckIcon,
  FlagIcon,
  QrCodeIcon,
  RefreshCwIcon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react"

import { PageHeader } from "@/components/shared/page-header"
import { Badge, type Tone } from "@/components/hq/badge"
import { Button } from "@/components/hq/button"
import { Card } from "@/components/hq/card"
import { Dialog } from "@/components/hq/dialog"
import { EmptyState } from "@/components/hq/empty-state"
import { Field, Textarea } from "@/components/hq/input"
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
  QR_STEPS,
  UNIT_STATUS,
  appUnits,
  ownershipProofs,
  qrOrders,
  rules,
} from "@/lib/data/app"
import { taka } from "@/lib/format"
import { logAudit, refresh } from "@/lib/store"
import { cn } from "@/lib/utils"

const STATUS_TONE: Record<string, Tone> = {
  Draft: "neutral",
  "Waiting for approval": "warning",
  Published: "success",
  "Agreement in progress": "violet",
  Rented: "primary",
  Unpublished: "danger",
}

/** Tell an open MyStay ID app prototype that a flat changed (test lab bus). */
const emitFlat = (unit: any, why: string) => {
  if (typeof window !== "undefined")
    window.MS?.emit("flat.status", {
      id: unit.id,
      status: unit.status.toLowerCase(),
      title: unit.title,
      who: "MyStay ID HQ",
      why,
    })
}

function Units() {
  const [status, setStatus] = useState("all")
  const [hiding, setHiding] = useState<any>(null)
  const [reason, setReason] = useState("")
  const shown = appUnits.filter(
    (u) =>
      status === "all" ||
      (status === "reported" ? u.reported : u.status === status)
  )
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {[
          ["all", "All", appUnits.length],
          ["reported", "Reported", appUnits.filter((u) => u.reported).length],
          ...[...UNIT_STATUS, "Unpublished"].map((s) => [
            s,
            s,
            appUnits.filter((u) => u.status === s).length,
          ]),
        ].map(([v, l, c]) => (
          <button
            key={v as string}
            onClick={() => setStatus(v as string)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px]",
              status === v
                ? "border-foreground bg-foreground text-background"
                : "bg-card hover:bg-muted"
            )}
          >
            {l}
            <span className="tabular-nums opacity-60">{c as number}</span>
          </button>
        ))}
      </div>
      <Card
        icon={Building2Icon}
        title="Units"
        description="Draft → Waiting for approval → Published → Agreement in progress → Rented (R2.2)"
        flush
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Unit</TableHead>
              <TableHead>Landlord</TableHead>
              <TableHead>Rent</TableHead>
              <TableHead>Photos</TableHead>
              <TableHead>Views · requests</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((u) => (
              <TableRow key={u.id}>
                <TableCell>
                  <span className="grid leading-tight">
                    <span className="font-medium">{u.title}</span>
                    <span className="text-[12px] text-muted-foreground">
                      {u.area}
                    </span>
                  </span>
                </TableCell>
                <TableCell>{u.landlord}</TableCell>
                <TableCell className="tabular-nums">{taka(u.rent)}</TableCell>
                <TableCell
                  className={cn(
                    "tabular-nums",
                    u.photos < rules.find((r) => r.id === "min_photos")!.live &&
                      "text-destructive"
                  )}
                >
                  {u.photos}
                </TableCell>
                <TableCell className="text-muted-foreground tabular-nums">
                  {u.views} · {u.requests}
                </TableCell>
                <TableCell>
                  <div className="grid gap-1">
                    <Badge tone={STATUS_TONE[u.status]}>{u.status}</Badge>
                    {u.reported && (
                      <span className="flex items-center gap-1 text-[12px] text-destructive">
                        <FlagIcon className="size-3" />
                        {u.reportReason}
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  {u.reported && (
                    <Button
                      size="xs"
                      variant="outline"
                      right="approve_listing"
                      onClick={() => {
                        u.reported = false
                        logAudit(
                          "Kept reported listing",
                          u.title,
                          "Report reviewed: no problem found"
                        )
                        refresh()
                        toast("Report closed. The listing stays up.")
                      }}
                    >
                      <CheckIcon />
                      Keep
                    </Button>
                  )}{" "}
                  {u.status === "Published" && (
                    <Button
                      size="xs"
                      variant="outline"
                      right="approve_listing"
                      onClick={() => setHiding(u)}
                    >
                      <EyeOffIcon />
                      Unpublish
                    </Button>
                  )}
                  {u.status === "Unpublished" && (
                    <Button
                      size="xs"
                      variant="outline"
                      right="approve_listing"
                      onClick={() => {
                        u.status = "Published"
                        logAudit("Re-listed unit", u.title, "Back in search")
                        emitFlat(u, "Re-listed by HQ")
                        refresh()
                        toast(`${u.title} is back in search`)
                      }}
                    >
                      <RefreshCwIcon />
                      Re-list
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <Dialog
        open={!!hiding}
        onClose={() => setHiding(null)}
        title={`Unpublish ${hiding?.title ?? ""}`}
        description="The flat leaves search at once. The landlord sees the reason and can fix it and re-list (R2.4)."
        footer={
          <>
            <Button variant="outline" onClick={() => setHiding(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              right="approve_listing"
              disabled={!reason.trim()}
              onClick={() => {
                hiding.status = "Unpublished"
                hiding.reported = false
                logAudit("Unpublished listing", hiding.title, reason.trim())
                emitFlat(hiding, reason.trim())
                setHiding(null)
                setReason("")
                refresh()
                toast("Unpublished. The landlord gets the reason.", EyeOffIcon)
              }}
            >
              <EyeOffIcon />
              Unpublish
            </Button>
          </>
        }
      >
        <Field label="Reason the landlord sees">
          <Textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. The photos show a different flat. Add photos of this unit to re-list."
          />
        </Field>
      </Dialog>
    </>
  )
}

function Proofs() {
  const [rejecting, setRejecting] = useState<any>(null)
  const [reason, setReason] = useState("")
  const open = ownershipProofs.filter((p) => !p.done)
  if (!open.length)
    return (
      <Card>
        <EmptyState
          icon={FileCheckIcon}
          title="No ownership proofs waiting"
          text="New buildings' first units appear here before they go live (R2.1)."
        />
      </Card>
    )
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {open.map((p) => (
          <Card
            key={p.id}
            icon={FileCheckIcon}
            title={p.building}
            description={`${p.area} · ${p.landlord}`}
          >
            <div className="grid gap-3 text-[13px]">
              <div className="rounded-xl border bg-muted/60 p-3">
                <div className="text-[12px] text-muted-foreground">
                  Document
                </div>
                <div className="font-medium">{p.doc}</div>
                <div className="mt-1 text-[12px] text-muted-foreground">
                  Sent {p.when}
                </div>
              </div>
              {p.match ? (
                <span className="flex items-center gap-1.5 text-success">
                  <CheckIcon className="size-4" />
                  Name matches the verified landlord
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-warning">
                  <TriangleAlertIcon className="size-4" />
                  {p.mismatch}
                </span>
              )}
              <div className="flex justify-end gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  right="approve_listing"
                  onClick={() => setRejecting(p)}
                >
                  <XIcon />
                  Reject
                </Button>
                <Button
                  size="sm"
                  right="approve_listing"
                  onClick={() => {
                    p.done = true
                    appUnits
                      .filter(
                        (u) =>
                          u.title === p.building || u.title.includes(p.building)
                      )
                      .forEach((u) => {
                        if (u.status === "Waiting for approval") {
                          u.status = "Published"
                          emitFlat(u, "Ownership proof approved")
                        }
                      })
                    qrOrders
                      .filter(
                        (q) => q.building === p.building && q.step === "Locked"
                      )
                      .forEach((q) => {
                        q.step = "Verifying"
                        q.note = ""
                      })
                    logAudit("Approved ownership proof", p.building, p.doc)
                    refresh()
                    toast(`${p.building} approved. Its first unit is live.`)
                  }}
                >
                  <CheckIcon />
                  Approve
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
      <Dialog
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title="Reject ownership proof"
        description="The landlord sees the reason and can send another document. The unit stays unpublished."
        footer={
          <>
            <Button variant="outline" onClick={() => setRejecting(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              right="approve_listing"
              disabled={!reason.trim()}
              onClick={() => {
                rejecting.done = true
                logAudit(
                  "Rejected ownership proof",
                  rejecting.building,
                  reason.trim()
                )
                setRejecting(null)
                setReason("")
                refresh()
                toast(
                  "Rejected. The landlord is asked for another document.",
                  XIcon
                )
              }}
            >
              Reject
            </Button>
          </>
        }
      >
        <Field label="Reason">
          <Textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. The name on the deed doesn't match the verified name."
          />
        </Field>
      </Dialog>
    </>
  )
}

function Stickers() {
  const fee = rules.find((r) => r.id === "qr_replacement")!.live as number
  return (
    <Card
      icon={QrCodeIcon}
      title="Building QR stickers"
      description={`Locked → Verifying → Printing → Shipped → Delivered → Active · replacements ${taka(fee)}`}
      flush
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Order</TableHead>
            <TableHead>Building</TableHead>
            <TableHead>Progress</TableHead>
            <TableHead>Code</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {qrOrders.map((q) => {
            const i = QR_STEPS.indexOf(q.step)
            const next = QR_STEPS[i + 1]
            return (
              <TableRow key={q.id}>
                <TableCell className="font-mono text-[12.5px]">
                  {q.id}
                </TableCell>
                <TableCell>
                  <span className="grid leading-tight">
                    <span className="font-medium">{q.building}</span>
                    <span className="text-[12px] text-muted-foreground">
                      {q.landlord} · {q.area}
                      {q.paid ? ` · paid ${taka(q.paid)}` : ""}
                    </span>
                  </span>
                </TableCell>
                <TableCell>
                  <div className="grid gap-1">
                    <div className="flex gap-1">
                      {QR_STEPS.map((s, k) => (
                        <span
                          key={s}
                          title={s}
                          className={cn(
                            "h-1.5 w-7 rounded-full",
                            k <= i
                              ? q.step === "Active"
                                ? "bg-success"
                                : "bg-primary"
                              : "bg-track"
                          )}
                        />
                      ))}
                    </div>
                    <span className="text-[12px]">
                      <b className="font-medium">{q.step}</b>
                      {q.note && (
                        <span className="text-muted-foreground">
                          {" "}
                          · {q.note}
                        </span>
                      )}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="font-mono text-[12.5px]">
                  {q.code}
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  {next && q.step !== "Locked" && (
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        q.step = next
                        q.note = ""
                        logAudit(
                          `QR sticker: ${next}`,
                          `${q.id} · ${q.building}`,
                          ""
                        )
                        refresh()
                        toast(`${q.id} moved to ${next}`, QrCodeIcon)
                      }}
                    >
                      Move to {next}
                    </Button>
                  )}{" "}
                  {q.step === "Active" && (
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        q.step = "Locked"
                        q.note = "Turned off: reported lost"
                        const code = `${q.code.slice(0, 3)}${Math.random().toString(36).slice(2, 6).toUpperCase()}`
                        qrOrders.unshift({
                          id: `QR-${2064 + qrOrders.length}`,
                          building: q.building,
                          landlord: q.landlord,
                          area: q.area,
                          step: "Verifying",
                          code,
                          paid: fee,
                          note: "Replacement for a lost sticker",
                        })
                        logAudit(
                          "QR sticker lost: replaced",
                          `${q.id} · ${q.building}`,
                          `Old code ${q.code} off; replacement ${taka(fee)}`
                        )
                        refresh()
                        toast(
                          "Old code turned off. Replacement ordered.",
                          QrCodeIcon
                        )
                      }}
                    >
                      Lost or damaged
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </Card>
  )
}

export function AppHomesPage() {
  const [tab, setTab] = useState("units")
  return (
    <>
      <PageHeader
        title="Flats & buildings"
        desc="Landlords' buildings and units in the app, the ownership proofs that unlock a building's first unit, and the QR stickers on their gates."
      />
      <div className="mb-4">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            {
              value: "units",
              label: "Units",
              icon: Building2Icon,
              count: appUnits.length,
            },
            {
              value: "proofs",
              label: "Ownership proofs",
              icon: FileCheckIcon,
              count: ownershipProofs.filter((p) => !p.done).length || null,
            },
            {
              value: "qr",
              label: "QR stickers",
              icon: QrCodeIcon,
              count: qrOrders.length,
            },
          ]}
        />
      </div>
      {tab === "units" && <Units />}
      {tab === "proofs" && <Proofs />}
      {tab === "qr" && <Stickers />}
    </>
  )
}
