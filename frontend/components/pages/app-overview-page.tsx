"use client"

import {
  ArrowRightIcon,
  Building2Icon,
  FileSignatureIcon,
  GaugeIcon,
  QrCodeIcon,
  RouteIcon,
  ShieldAlertIcon,
  SmartphoneIcon,
} from "lucide-react"

import { PublishBar } from "@/components/app/publish-bar"
import { useAccess } from "@/components/shell/access-context"
import { PageHeader } from "@/components/shared/page-header"
import { Notice } from "@/components/shared/notice"
import { Badge } from "@/components/hq/badge"
import { Button } from "@/components/hq/button"
import { Card } from "@/components/hq/card"
import { Tile } from "@/components/kit/panel"
import {
  JOURNEYS,
  appSettings,
  appUnits,
  features,
  ownershipProofs,
  qrOrders,
  rentRecords,
  rules,
  scoreLedger,
} from "@/lib/data/app"
import { pendingChanges } from "@/lib/app-config"

const ROLE = { t: "Tenant", l: "Landlord", a: "Both" } as const

/** Which HQ page controls each journey. */
const CONTROL: Record<string, [string, string]> = {
  J1: ["verify", "Verification queue"],
  J2: ["app-homes", "Flats & buildings"],
  J3: ["app-tenancies", "Tenancies"],
  J4: ["app-tenancies", "Tenancies"],
  J5: ["app-tenancies", "Tenancies"],
  J6: ["app-tenancies", "Tenancies"],
  J7: ["app-tenancies", "Tenancies"],
  J8: ["app-tenancies", "Tenancies"],
  J9: ["support", "Support inbox"],
  J10: ["app-tenancies", "Tenancies"],
  J11: ["app-tenancies", "Tenancies"],
  J12: ["reports", "Reports & disputes"],
  J13: ["app-homes", "Flats & buildings"],
  J14: ["app-homes", "Flats & buildings"],
}

export function AppOverviewPage({ nav }: { nav?: any }) {
  const access = useAccess()
  const open = (id: string) => !access || access.levelFor(id) !== "none"
  const pending = pendingChanges().length
  const work: [React.ElementType, string, number, string, string][] = [
    [
      ShieldAlertIcon,
      "Ownership proofs to check",
      ownershipProofs.filter((p) => !p.done).length,
      "app-homes",
      "First units can't go live until approved",
    ],
    [
      QrCodeIcon,
      "QR stickers to move on",
      qrOrders.filter((q) => ["Verifying", "Printing"].includes(q.step)).length,
      "app-homes",
      "Verifying and printing",
    ],
    [
      Building2Icon,
      "Reported listings",
      appUnits.filter((u) => u.reported).length,
      "app-homes",
      "Review, then keep or unpublish",
    ],
    [
      FileSignatureIcon,
      'Payments marked "Something\'s wrong"',
      rentRecords.filter((r) => r.status === "Something's wrong").length,
      "app-tenancies",
      "Can become a dispute",
    ],
    [
      GaugeIcon,
      "Score entries contested",
      scoreLedger.filter((s) => s.contested && !s.removed).length,
      "app-score",
      "Staff can remove a wrong entry (R0.10)",
    ],
  ]
  return (
    <>
      <PageHeader
        title="MyStay ID app"
        desc="Everything tenants and landlords see in the app, and the controls behind it. Rules, features and notifications go live when you publish."
      >
        <PublishBar />
      </PageHeader>

      {appSettings.live.maintenance && (
        <Notice tone="warning" className="mb-4">
          The app is in maintenance mode: &ldquo;
          {appSettings.live.maintenanceText}&rdquo;
        </Notice>
      )}

      <div className="mb-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-3">
        {[
          [
            "Rules",
            `${rules.length}`,
            "numbered rules with values",
            "app-rules",
          ],
          [
            "Features on",
            `${features.filter((f) => f.live).length} of ${features.length}`,
            `${features.filter((f) => f.live && f.rollout < 100).length} rolling out`,
            "app-features",
          ],
          [
            "Listed units",
            `${appUnits.filter((u) => u.status === "Published").length}`,
            `${appUnits.length} in the sample`,
            "app-homes",
          ],
          [
            "Unpublished changes",
            `${pending}`,
            pending ? "Review and publish" : "App is up to date",
            "app-rules",
          ],
        ].map(([label, value, sub, page]) => (
          <button
            key={label}
            onClick={() => open(page) && nav.go(page)}
            className="text-left"
          >
            <Tile className="h-full transition-colors hover:border-primary/40">
              <div className="text-[12.5px] text-muted-foreground">{label}</div>
              <div className="mt-1 text-[26px] font-semibold tabular-nums">
                {value}
              </div>
              <div className="text-[12.5px] text-muted-foreground">{sub}</div>
            </Tile>
          </button>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card
          icon={RouteIcon}
          title="Journeys"
          description="The 14 journeys in the app and where HQ controls each one"
          flush
        >
          <div className="divide-y">
            {JOURNEYS.map((j) => {
              const feats = features.filter((f) => f.journey === j.id)
              const off = feats.filter((f) => !f.live).length
              const [page, pageTitle] = CONTROL[j.id]
              return (
                <div key={j.id} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="w-10 shrink-0 rounded-md bg-muted py-0.5 text-center text-[12px] font-semibold text-muted-foreground tabular-nums">
                    {j.id}
                  </span>
                  <span className="grid min-w-0 flex-1 leading-tight">
                    <span className="truncate text-[13.5px] font-medium">
                      {j.name}
                    </span>
                    <span className="text-[12px] text-muted-foreground">
                      {ROLE[j.role]} ·{" "}
                      {
                        rules.filter(
                          (r) =>
                            r.rule.startsWith(`R${j.id.slice(1)}.`) ||
                            r.rule === j.id
                        ).length
                      }{" "}
                      rules · {feats.length} features
                    </span>
                  </span>
                  {off > 0 ? (
                    <Badge tone="warning">{off} off</Badge>
                  ) : (
                    <Badge tone="success">Live</Badge>
                  )}
                  {open(page) && (
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => nav.go(page)}
                    >
                      {pageTitle}
                      <ArrowRightIcon />
                    </Button>
                  )}
                </div>
              )
            })}
          </div>
        </Card>
        <Card
          icon={SmartphoneIcon}
          title="Waiting on HQ"
          description="App work only staff can finish"
          flush
        >
          <div className="divide-y">
            {work.map(([Icon, label, count, page, sub]) => (
              <button
                key={label}
                disabled={!open(page)}
                onClick={() => nav.go(page)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/50 disabled:opacity-60"
              >
                <Icon className="size-[18px] shrink-0 text-muted-foreground" />
                <span className="grid min-w-0 flex-1 leading-tight">
                  <span className="text-[13.5px] font-medium">{label}</span>
                  <span className="text-[12px] text-muted-foreground">
                    {sub}
                  </span>
                </span>
                <span className="text-[16px] font-semibold tabular-nums">
                  {count}
                </span>
              </button>
            ))}
          </div>
        </Card>
      </div>
    </>
  )
}
