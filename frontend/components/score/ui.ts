"use client"

import { useSyncExternalStore } from "react"

import type { ActionId, SignalKind } from "@/lib/data/score"

/*
 * Which score profile is open and which action dialog is showing. Module-level
 * so any screen (radar, directory, the user drawer) can open them; the
 * ScoreLayer mounted on the score pages renders them.
 */

type State = {
  sheet: string | null
  action: { uid: string; action: ActionId; signal?: SignalKind } | null
}

let state: State = { sheet: null, action: null }
const listeners = new Set<() => void>()
const set = (next: Partial<State>) => {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

export const useScoreUi = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
    () => state
  )

export const openScore = (uid: string | null) => set({ sheet: uid })
export const openAction = (
  uid: string,
  action: ActionId,
  signal?: SignalKind
) => set({ action: { uid, action, signal } })
export const closeAction = () => set({ action: null })
