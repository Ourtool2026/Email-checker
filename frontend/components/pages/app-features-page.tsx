"use client"

import { useState } from "react"
import {
  PowerIcon,
  SettingsIcon,
  SmartphoneIcon,
  ToggleRightIcon,
} from "lucide-react"

import { PublishBar } from "@/components/app/publish-bar"
import { useActionGate } from "@/components/shell/access-context"
import { PageHeader } from "@/components/shared/page-header"
import { Badge } from "@/components/hq/badge"
import { Card } from "@/components/hq/card"
import { Field, Input, Select, Textarea } from "@/components/hq/input"
import { Switch } from "@/components/hq/switch"
import { Tabs } from "@/components/hq/tabs"
import { JOURNEYS, appSettings, features, type Feature } from "@/lib/data/app"
import { refresh } from "@/lib/store"
import { cn } from "@/lib/utils"

const ROLE_LABEL = { t: "Tenant", l: "Landlord" }
const ROLLOUTS = [0, 5, 10, 25, 50, 75, 100]

function FeatureRow({ f }: { f: Feature }) {
  const gate = useActionGate(`Change ${f.label}`, "app_control")
  const changed = f.draft !== f.live || f.draftRollout !== f.rollout
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3",
        changed && "bg-warning/[0.06]"
      )}
    >
      <span className="grid min-w-0 flex-1 basis-[240px] leading-tight">
        <span className="text-[13.5px] font-medium">{f.label}</span>
        <span className="text-[12px] text-muted-foreground">
          {f.note ?? `Live: ${f.live ? `on for ${f.rollout}%` : "off"}`}
        </span>
      </span>
      <span className="flex gap-1">
        {f.roles.map((r) => (
          <Badge key={r} tone={r === "t" ? "primary" : "orange"} dot={false}>
            {ROLE_LABEL[r]}
          </Badge>
        ))}
      </span>
      <Select
        aria-label={`${f.label} rollout`}
        className="h-8 w-[110px]"
        disabled={!f.draft || gate?.kind === "disabled"}
        value={String(f.draftRollout)}
        onChange={(e) => {
          f.draftRollout = Number(e.target.value)
          refresh()
        }}
      >
        {ROLLOUTS.map((r) => (
          <option key={r} value={r}>
            {r}% of users
          </option>
        ))}
      </Select>
      <Switch
        checked={f.draft}
        label={f.label}
        right="app_control"
        onChange={(on) => {
          f.draft = on
          if (on && f.draftRollout === 0) f.draftRollout = 100
          refresh()
        }}
      />
    </div>
  )
}

function KillSwitch({
  label,
  sub,
  ids,
}: {
  label: string
  sub: string
  ids: string[]
}) {
  const list = features.filter((f) => ids.includes(f.id))
  const on = list.every((f) => f.draft)
  return (
    <div className="flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-card">
      <PowerIcon
        className={cn(
          "size-[18px] shrink-0",
          on ? "text-success" : "text-destructive"
        )}
      />
      <span className="grid min-w-0 flex-1 leading-tight">
        <span className="text-[13.5px] font-medium">{label}</span>
        <span className="text-[12px] text-muted-foreground">{sub}</span>
      </span>
      <Switch
        checked={on}
        label={label}
        right="app_control"
        onChange={(v) => {
          list.forEach((f) => (f.draft = v))
          refresh()
        }}
      />
    </div>
  )
}

function AppSettingsTab() {
  const gate = useActionGate("Change app settings", "app_control")
  const locked = gate?.kind === "disabled"
  const d = appSettings.draft
  const set = (patch: Partial<typeof d>) => {
    Object.assign(appSettings.draft, patch)
    refresh()
  }
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card
        icon={PowerIcon}
        title="Maintenance mode"
        description="Shows a full-screen message instead of the app. Payments and messages wait."
      >
        <div className="grid gap-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13.5px]">Put the app in maintenance</span>
            <Switch
              checked={d.maintenance}
              label="Maintenance mode"
              right="app_control"
              onChange={(v) => set({ maintenance: v })}
            />
          </div>
          <Field label="Message people see (English; Bangla comes from Content)">
            <Textarea
              disabled={locked}
              rows={2}
              value={d.maintenanceText}
              onChange={(e) => set({ maintenanceText: e.target.value })}
            />
          </Field>
        </div>
      </Card>
      <Card
        icon={SmartphoneIcon}
        title="Versions"
        description="Older apps than the minimum must update before opening."
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label="Oldest version allowed">
            <Input
              disabled={locked}
              value={d.minVersion}
              onChange={(e) => set({ minVersion: e.target.value })}
            />
          </Field>
          <Field label="Latest version (store)">
            <Input
              disabled={locked}
              value={d.latestVersion}
              onChange={(e) => set({ latestVersion: e.target.value })}
            />
          </Field>
        </div>
      </Card>
      <Card
        icon={SettingsIcon}
        title="Defaults for new installs"
        description="People can change both any time in Settings (R13.1)."
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label="Language">
            <Select
              disabled={locked}
              value={d.defaultLanguage}
              onChange={(e) =>
                set({ defaultLanguage: e.target.value as "en" | "bn" })
              }
            >
              <option value="en">English</option>
              <option value="bn">বাংলা</option>
            </Select>
          </Field>
          <Field label="Theme">
            <Select
              disabled={locked}
              value={d.defaultTheme}
              onChange={(e) =>
                set({
                  defaultTheme: e.target.value as "auto" | "light" | "dark",
                })
              }
            >
              <option value="auto">Follow the phone</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </Select>
          </Field>
        </div>
      </Card>
    </div>
  )
}

export function AppFeaturesPage() {
  const [tab, setTab] = useState("features")
  return (
    <>
      <PageHeader
        title="Features & screens"
        desc="Turn parts of the app on or off for tenants and landlords, roll them out to a share of users, and run maintenance and version checks."
      >
        <PublishBar />
      </PageHeader>
      <div className="mb-4">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            {
              value: "features",
              label: "Features",
              icon: ToggleRightIcon,
              count: features.length,
            },
            { value: "app", label: "App and versions", icon: SmartphoneIcon },
          ]}
        />
      </div>
      {tab === "app" ? (
        <AppSettingsTab />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-3">
            <KillSwitch
              label="New sign-ups"
              sub="Tenants and landlords"
              ids={["signup_tenant", "signup_landlord"]}
            />
            <KillSwitch
              label="In-app rent payments"
              sub="bKash, card and bank; outside payments still record"
              ids={["pay_bkash", "pay_card", "pay_bank"]}
            />
            <KillSwitch
              label="Messaging"
              sub="Threads between tenants and landlords"
              ids={["messaging"]}
            />
          </div>
          <div className="grid gap-4">
            {JOURNEYS.concat([
              { id: "ID", name: "Living ID", role: "t" },
              { id: "App", name: "Whole app", role: "a" },
            ])
              .filter((j) => features.some((f) => f.journey === j.id))
              .map((j) => (
                <Card
                  key={j.id}
                  title={`${j.id === "ID" || j.id === "App" ? "" : `${j.id} · `}${j.name}`}
                  flush
                >
                  <div className="divide-y">
                    {features
                      .filter((f) => f.journey === j.id)
                      .map((f) => (
                        <FeatureRow key={f.id} f={f} />
                      ))}
                  </div>
                </Card>
              ))}
          </div>
        </>
      )}
    </>
  )
}
