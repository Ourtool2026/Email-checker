"use client"

import * as React from "react"
import { CloudUploadIcon, HistoryIcon, RotateCcwIcon } from "lucide-react"

import { useAccess } from "@/components/shell/access-context"
import { Badge } from "@/components/hq/badge"
import { Button } from "@/components/hq/button"
import { Dialog } from "@/components/hq/dialog"
import { Field, Input } from "@/components/hq/input"
import { toast } from "@/components/hq/toast"
import { appConfig } from "@/lib/data/app"
import {
  discardAppDrafts,
  pendingChanges,
  publishAppConfig,
} from "@/lib/app-config"

/**
 * Live version, unpublished changes, and Review & publish. Shown on every
 * page that edits the app config, so drafts are never forgotten.
 */
export function PublishBar() {
  const access = useAccess()
  const [open, setOpen] = React.useState(false)
  const [note, setNote] = React.useState("")
  const changes = pendingChanges()
  return (
    <>
      <span className="hidden items-center gap-1.5 text-[12.5px] text-muted-foreground md:flex">
        <HistoryIcon className="size-3.5" />
        Live v{appConfig.version} · {appConfig.publishedBy},{" "}
        {appConfig.publishedAt}
      </span>
      {changes.length > 0 && (
        <Badge tone="warning">{changes.length} unpublished</Badge>
      )}
      <Button
        variant={changes.length ? "default" : "outline"}
        disabled={!changes.length}
        right="app_control"
        onClick={() => setOpen(true)}
      >
        <CloudUploadIcon />
        Review and publish
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={`Publish v${appConfig.version + 1} to the app`}
        description="Every phone picks this up the next time the app opens. It's written to the Audit log."
        width="max-w-[560px]"
        footer={
          <>
            <Button
              variant="ghost"
              right="app_control"
              onClick={() => {
                discardAppDrafts()
                setOpen(false)
                toast("Changes discarded", RotateCcwIcon)
              }}
            >
              <RotateCcwIcon />
              Discard changes
            </Button>
            <Button
              right="app_control"
              onClick={() => {
                const v = publishAppConfig(access?.subject.name ?? "HQ", note)
                setOpen(false)
                setNote("")
                if (v)
                  toast(
                    `Published v${v}. The app gets it on next open.`,
                    CloudUploadIcon
                  )
              }}
            >
              <CloudUploadIcon />
              Publish {changes.length} change{changes.length === 1 ? "" : "s"}
            </Button>
          </>
        }
      >
        <div className="divide-y rounded-xl border">
          {changes.map((c, i) => (
            <div
              key={i}
              className="flex items-center gap-3 px-3 py-2 text-[13px]"
            >
              <Badge tone="neutral" dot={false}>
                {c.area}
              </Badge>
              <span className="min-w-0 flex-1 truncate">{c.label}</span>
              <span className="text-muted-foreground tabular-nums line-through">
                {c.from}
              </span>
              <span className="font-medium tabular-nums">{c.to}</span>
            </div>
          ))}
        </div>
        <Field label="Why (optional, shown in the Audit log)">
          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Eid travel week: longer grace"
          />
        </Field>
      </Dialog>
    </>
  )
}
