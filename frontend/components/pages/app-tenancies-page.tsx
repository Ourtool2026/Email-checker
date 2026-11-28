"use client"

import { useState } from "react"
import {
  BanknoteIcon,
  CalendarClockIcon,
  CheckIcon,
  FileSignatureIcon,
  FileTextIcon,
  LockIcon,
  MessageSquareQuoteIcon,
  PencilIcon,
  SendIcon,
  Trash2Icon,
  WalletIcon,
  XCircleIcon,
} from "lucide-react"

import { PageHeader } from "@/components/shared/page-header"
import { Notice } from "@/components/shared/notice"
import { Badge, type Tone } from "@/components/hq/badge"
import { Button } from "@/components/hq/button"
import { Card } from "@/components/hq/card"
import { Dialog } from "@/components/hq/dialog"
import { Field, Input, Textarea } from "@/components/hq/input"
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
  AGREEMENT_FIELDS,
  agreements,
  appRequests,
  appVisits,
  deposits,
  recommendations,
  rentRecords,
  rules,
  scoreLedger,
} from "@/lib/data/app"
import { taka } from "@/lib/format"
import { logAudit, refresh } from "@/lib/store"

const TONE: Record<string, Tone> = {
  Sent: "primary",
  Viewed: "violet",
  Accepted: "success",
  Declined: "neutral",
  Expired: "neutral",
  Withdrawn: "neutral",
  Booked: "primary",
  "Cancelled late": "warning",
  "No-show": "warning",
  "Waiting for signatures": "warning",
  Active: "success",
  Void: "danger",
  "Paid on time": "success",
  "Paid late": "warning",
  "Waiting for confirmation": "neutral",
  Failed: "danger",
  "Something's wrong": "danger",
  Corrected: "primary",
}

const ruleValue = (id: string) => rules.find((r) => r.id === id)!.live

/** A reason dialog for staff actions that change a user's record. */
function ReasonDialog({
  target,
  title,
  description,
  action,
  extra,
  onConfirm,
  onClose,
}: {
  target: any
  title: string
  description: string
  action: string
  extra?: React.ReactNode
  onConfirm: (reason: string) => void
  onClose: () => void
}) {
  const [reason, setReason] = useState("")
  return (
    <Dialog
      open={!!target}
      onClose={onClose}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={!reason.trim()}
            onClick={() => {
              onConfirm(reason.trim())
              setReason("")
            }}
          >
            {action}
          </Button>
        </>
      }
    >
      {extra}
      <Field label="Reason (shown to both sides and in the Audit log)">
        <Textarea
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>
    </Dialog>
  )
}

function Requests() {
  const [closing, setClosing] = useState<any>(null)
  return (
    <div className="grid gap-4">
      <Card
        icon={SendIcon}
        title="Rental requests"
        description={`Up to ${ruleValue("max_requests")} open per tenant; they expire after ${ruleValue("request_expiry")} days without a decision (R4.1, R4.2)`}
        flush
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Request</TableHead>
              <TableHead>Tenant</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead>Household</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {appRequests.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-mono text-[12.5px]">
                  {r.id}
                </TableCell>
                <TableCell className="font-medium">{r.tenant}</TableCell>
                <TableCell>{r.unit}</TableCell>
                <TableCell>{r.household}</TableCell>
                <TableCell>
                  <div className="grid gap-0.5">
                    <Badge tone={TONE[r.status]}>{r.status}</Badge>
                    {r.expiresIn != null && (
                      <span
                        className={
                          r.expiresIn <= 1
                            ? "text-[12px] text-warning"
                            : "text-[12px] text-muted-foreground"
                        }
                      >
                        Expires in {r.expiresIn} day
                        {r.expiresIn === 1 ? "" : "s"}
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  {["Sent", "Viewed"].includes(r.status) && (
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => setClosing(r)}
                    >
                      <XCircleIcon />
                      Close request
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <Card
        icon={CalendarClockIcon}
        title="Visits"
        description={`Free cancellation until ${ruleValue("visit_cancel")} hours before; later ones and no-shows are recorded with no penalty (R3.3)`}
        flush
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Visit</TableHead>
              <TableHead>Tenant</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead>When</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {appVisits.map((v) => (
              <TableRow key={v.id}>
                <TableCell className="font-mono text-[12.5px]">
                  {v.id}
                </TableCell>
                <TableCell className="font-medium">{v.tenant}</TableCell>
                <TableCell>{v.unit}</TableCell>
                <TableCell>{v.when}</TableCell>
                <TableCell>
                  <div className="grid gap-0.5">
                    <Badge tone={TONE[v.status]}>{v.status}</Badge>
                    {v.note && (
                      <span className="text-[12px] text-muted-foreground">
                        {v.note}
                      </span>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <ReasonDialog
        target={closing}
        title={`Close ${closing?.id ?? ""}`}
        description="The request closes and the landlord's full-history access ends (R0.8). The tenant can send a new one."
        action="Close request"
        onClose={() => setClosing(null)}
        onConfirm={(reason) => {
          closing.status = "Withdrawn"
          closing.expiresIn = null
          logAudit(
            "Closed rental request",
            `${closing.id} · ${closing.tenant}`,
            reason
          )
          setClosing(null)
          refresh()
          toast("Request closed")
        }}
      />
    </div>
  )
}

function Agreements() {
  const [voiding, setVoiding] = useState<any>(null)
  const legalOk = ruleValue("legal_wording_ok")
  return (
    <div className="grid gap-4">
      {!legalOk && (
        <Notice tone="warning">
          E-signing waits for legal counsel to confirm the signature wording
          (R6.7). Agreements below are from the pilot.
        </Notice>
      )}
      <Card
        icon={FileSignatureIcon}
        title="Agreements"
        description={`Unsigned agreements expire ${ruleValue("agreement_expiry")} days after they were last sent; any change makes a new version and clears signatures (R6.4, R6.5)`}
        flush
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Agreement</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead>Signed</TableHead>
              <TableHead>Version</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {agreements.map((a) => (
              <TableRow key={a.id}>
                <TableCell className="font-mono text-[12.5px]">
                  {a.id}
                </TableCell>
                <TableCell>
                  <span className="grid leading-tight">
                    <span className="font-medium">{a.unit}</span>
                    <span className="text-[12px] text-muted-foreground">
                      {a.parties.join(" · ")}
                    </span>
                  </span>
                </TableCell>
                <TableCell className="tabular-nums">
                  {a.signed.length} of {a.parties.length}
                </TableCell>
                <TableCell className="tabular-nums">
                  v{a.version} · {a.clauses} custom clause
                  {a.clauses === 1 ? "" : "s"}
                </TableCell>
                <TableCell>
                  <Badge tone={TONE[a.status] ?? "neutral"}>{a.status}</Badge>
                </TableCell>
                <TableCell className="text-right">
                  {a.status === "Waiting for signatures" && (
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => setVoiding(a)}
                    >
                      <XCircleIcon />
                      Void
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <Card
        icon={FileTextIcon}
        title="Agreement template"
        description="MyStay ID's fixed template. Landlords can change only the fields marked editable, plus custom clauses labelled “Added by landlord” (R6.1)."
      >
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {AGREEMENT_FIELDS.map(([label, editable]) => (
            <div
              key={label}
              className="flex items-center gap-2 rounded-xl border px-3 py-2 text-[13px]"
            >
              {editable ? (
                <PencilIcon className="size-3.5 text-primary" />
              ) : (
                <LockIcon className="size-3.5 text-muted-foreground" />
              )}
              <span className="flex-1">{label}</span>
              <span className="text-[12px] text-muted-foreground">
                {editable ? "Landlord fills" : "Fixed"}
              </span>
            </div>
          ))}
        </div>
      </Card>
      <ReasonDialog
        target={voiding}
        title={`Void ${voiding?.id ?? ""}`}
        description="All signatures are cleared and the parties are told why. The landlord can send a new version."
        action="Void agreement"
        onClose={() => setVoiding(null)}
        onConfirm={(reason) => {
          voiding.status = "Void"
          voiding.signed = []
          logAudit(
            "Voided agreement",
            `${voiding.id} · ${voiding.unit}`,
            reason
          )
          setVoiding(null)
          refresh()
          toast("Agreement voided")
        }}
      />
    </div>
  )
}

function Rent() {
  const [fixing, setFixing] = useState<any>(null)
  const [amount, setAmount] = useState("")
  return (
    <div className="grid gap-4">
      <Card
        icon={BanknoteIcon}
        title="Rent records"
        description={`In-app payments go straight to the landlord; MyStay ID takes ${ruleValue("rent_fee")}%. On time means by the due day plus ${ruleValue("grace_days")} grace days (R8.1, R8.3)`}
        flush
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Payment</TableHead>
              <TableHead>Tenant · unit</TableHead>
              <TableHead>Month</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rentRecords.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-mono text-[12.5px]">
                  {p.id}
                </TableCell>
                <TableCell>
                  <span className="grid leading-tight">
                    <span className="font-medium">{p.tenant}</span>
                    <span className="text-[12px] text-muted-foreground">
                      {p.unit}
                    </span>
                  </span>
                </TableCell>
                <TableCell>{p.month}</TableCell>
                <TableCell className="tabular-nums">{taka(p.amount)}</TableCell>
                <TableCell>{p.method}</TableCell>
                <TableCell>
                  <div className="grid gap-0.5">
                    <Badge tone={TONE[p.status] ?? "neutral"}>{p.status}</Badge>
                    {p.reason && (
                      <span className="max-w-[260px] text-[12px] text-muted-foreground">
                        {p.reason}
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  {p.status === "Something's wrong" && (
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        setAmount(String(p.amount))
                        setFixing(p)
                      }}
                    >
                      <PencilIcon />
                      Correct record
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <Card
        icon={WalletIcon}
        title="Deposits"
        description="Recorded only: MyStay ID never holds deposits (R7.1). Deductions need a reason; no answer in 7 days counts as confirmed (R10.2, R10.3)"
        flush
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Deposit</TableHead>
              <TableHead>Tenant · landlord</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Recorded</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {deposits.map((d) => (
              <TableRow key={d.id}>
                <TableCell className="font-mono text-[12.5px]">
                  {d.id}
                </TableCell>
                <TableCell>
                  {d.tenant} · {d.landlord}
                </TableCell>
                <TableCell className="tabular-nums">{taka(d.amount)}</TableCell>
                <TableCell>{d.recorded}</TableCell>
                <TableCell>
                  <div className="grid gap-0.5">
                    <Badge tone={d.confirmed ? "success" : "warning"}>
                      {d.status}
                    </Badge>
                    {d.deductions && (
                      <span className="text-[12px] text-muted-foreground">
                        {d.deductions
                          .map(
                            ([why, amt]: [string, number]) =>
                              `${why} ${taka(amt)}`
                          )
                          .join(" · ")}
                      </span>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <ReasonDialog
        target={fixing}
        title={`Correct ${fixing?.id ?? ""}`}
        description="A dispute action (R12.3): the record changes for both sides, and the Living Score follows the corrected record."
        action="Save correction"
        extra={
          <Field label="Amount actually paid (৳)">
            <Input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
        }
        onClose={() => setFixing(null)}
        onConfirm={(reason) => {
          const was = fixing.amount
          fixing.amount = Number(amount) || was
          fixing.status = "Corrected"
          fixing.confirmed = true
          fixing.reason = `Corrected by HQ: ${reason}`
          logAudit(
            "Corrected rent record",
            `${fixing.id} · ${fixing.tenant}`,
            `${taka(was)} → ${taka(fixing.amount)} · ${reason}`
          )
          setFixing(null)
          refresh()
          toast("Record corrected for both sides", CheckIcon)
        }}
      />
    </div>
  )
}

function Recommendations() {
  const [removing, setRemoving] = useState<any>(null)
  return (
    <>
      <Card
        icon={MessageSquareQuoteIcon}
        title="Recommendations"
        description={`Required to close a tenancy within ${ruleValue("rec_deadline")} days. “Yes” adds ${ruleValue("score_rec")} points. Can't be edited; staff can remove one after a dispute (R11.1–R11.3)`}
        flush
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tenant</TableHead>
              <TableHead>From</TableHead>
              <TableHead>Recommends</TableHead>
              <TableHead>What they wrote</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {recommendations.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.tenant}</TableCell>
                <TableCell>{r.landlord}</TableCell>
                <TableCell>
                  {r.removed ? (
                    <Badge tone="danger">Removed</Badge>
                  ) : (
                    <Badge tone={r.yes ? "success" : "warning"}>
                      {r.yes ? "Yes" : "No"}
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="max-w-[360px]">
                  <span
                    className={
                      r.removed ? "text-muted-foreground line-through" : ""
                    }
                  >
                    {r.text}
                  </span>
                  {r.disputed && !r.removed && (
                    <span className="block text-[12px] text-warning">
                      Disputed by the tenant
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {r.disputed && !r.removed && (
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => setRemoving(r)}
                    >
                      <Trash2Icon />
                      Remove
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <ReasonDialog
        target={removing}
        title="Remove recommendation"
        description="It disappears from the tenant's Living ID. Any points it gave are taken back."
        action="Remove"
        onClose={() => setRemoving(null)}
        onConfirm={(reason) => {
          removing.removed = true
          if (removing.yes)
            scoreLedger.unshift({
              id: `SL-${9100 + scoreLedger.length}`,
              who: removing.tenant,
              lid: "",
              event: "Recommendation removed after dispute",
              points: -(ruleValue("score_rec") as number),
              when: "Just now",
              source: "Staff decision",
              removed: false,
            })
          logAudit(
            "Removed recommendation",
            `${removing.tenant} · from ${removing.landlord}`,
            reason
          )
          setRemoving(null)
          refresh()
          toast("Recommendation removed")
        }}
      />
    </>
  )
}

export function AppTenanciesPage() {
  const [tab, setTab] = useState("requests")
  return (
    <>
      <PageHeader
        title="Tenancies"
        desc="Every step between a tenant and a landlord in the app: requests and visits, agreements, rent and deposits, and the recommendation that closes a tenancy."
      />
      <div className="no-scrollbar mb-4 overflow-x-auto">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            {
              value: "requests",
              label: "Requests & visits",
              icon: SendIcon,
              count: appRequests.filter((r) =>
                ["Sent", "Viewed"].includes(r.status)
              ).length,
            },
            {
              value: "agreements",
              label: "Agreements",
              icon: FileSignatureIcon,
              count:
                agreements.filter((a) => a.status === "Waiting for signatures")
                  .length || null,
            },
            {
              value: "rent",
              label: "Rent & deposits",
              icon: BanknoteIcon,
              count:
                rentRecords.filter((r) => r.status === "Something's wrong")
                  .length || null,
            },
            {
              value: "recs",
              label: "Recommendations",
              icon: MessageSquareQuoteIcon,
              count:
                recommendations.filter((r) => r.disputed && !r.removed)
                  .length || null,
            },
          ]}
        />
      </div>
      {tab === "requests" && <Requests />}
      {tab === "agreements" && <Agreements />}
      {tab === "rent" && <Rent />}
      {tab === "recs" && <Recommendations />}
    </>
  )
}
