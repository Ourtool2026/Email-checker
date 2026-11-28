"use client"

import {
  BellRingIcon,
  LockIcon,
  MailIcon,
  MessageSquareIcon,
  SmartphoneIcon,
} from "lucide-react"

import { PublishBar } from "@/components/app/publish-bar"
import { useHQ } from "@/components/shell/hq-context"
import { PageHeader } from "@/components/shared/page-header"
import { Badge } from "@/components/hq/badge"
import { Button } from "@/components/hq/button"
import { Card } from "@/components/hq/card"
import { Switch } from "@/components/hq/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/hq/table"
import { Tooltip } from "@/components/hq/tooltip"
import { CHANNELS, notifyEvents, rules } from "@/lib/data/app"
import { refresh } from "@/lib/store"
import { cn } from "@/lib/utils"

const CHANNEL = {
  push: ["Push", SmartphoneIcon],
  sms: ["SMS", MessageSquareIcon],
  email: ["Email", MailIcon],
} as const

export function AppNotificationsPage() {
  const hq = useHQ()
  const before = rules.find((r) => r.id === "remind_before")!.live
  return (
    <>
      <PageHeader
        title="App notifications"
        desc="Which channel each event in the app uses. Push is free; every SMS costs money, so keep it for what people must not miss."
      >
        <PublishBar />
      </PageHeader>
      <Card
        icon={BellRingIcon}
        title="Events and channels"
        description={`Rent reminders go ${before} days before, on the due day, and the day after grace ends (R8.6)`}
        actions={
          <Button
            size="sm"
            variant="outline"
            onClick={() => hq?.nav.go("templates")}
          >
            Edit message wording
          </Button>
        }
        flush
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Event</TableHead>
              <TableHead>Sent to</TableHead>
              {CHANNELS.map((c) => {
                const [label, Icon] = CHANNEL[c]
                return (
                  <TableHead key={c} className="text-center">
                    <span className="inline-flex items-center gap-1.5">
                      <Icon className="size-3.5" />
                      {label}
                    </span>
                  </TableHead>
                )
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {notifyEvents.map((e) => {
              const changed = CHANNELS.some((c) => e.draft[c] !== e.live[c])
              return (
                <TableRow
                  key={e.id}
                  className={cn(changed && "bg-warning/[0.06]")}
                >
                  <TableCell>
                    <span className="grid leading-tight">
                      <span className="font-medium">{e.label}</span>
                      <span className="text-[12px] text-muted-foreground">
                        {e.journey}
                      </span>
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge tone="neutral" dot={false}>
                      {e.to}
                    </Badge>
                  </TableCell>
                  {CHANNELS.map((c) => (
                    <TableCell key={c} className="text-center">
                      {e.locked?.includes(c) ? (
                        <Tooltip label="Always sent: the app can't work without it">
                          <span className="inline-flex items-center gap-1 text-[12px] text-muted-foreground">
                            <LockIcon className="size-3.5" />
                            Always
                          </span>
                        </Tooltip>
                      ) : (
                        <span className="inline-flex">
                          <Switch
                            checked={e.draft[c]}
                            label={`${e.label} by ${CHANNEL[c][0]}`}
                            onChange={(on) => {
                              e.draft[c] = on
                              refresh()
                            }}
                          />
                        </span>
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </Card>
    </>
  )
}
