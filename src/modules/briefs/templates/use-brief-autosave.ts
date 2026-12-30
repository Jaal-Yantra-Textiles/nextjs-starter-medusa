"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import { saveBrief, type BriefView, type SaveBriefInput } from "@lib/data/briefs"
import { mergePatches, savePatch, splitPatch, type BriefPatch } from "@lib/util/brief-save"

const LOST = "Could not save just now. Nothing you chose is lost: we keep trying while this page is open."
const RETRY_FIRST = 3000
const RETRY_LONGEST = 30_000

/**
 * Saves her choices shortly after she makes them, one request at a time, so an
 * older answer can never land after a newer one. The boxes stay usable. What
 * could not be sent is kept and tried again; only a refused change is dropped.
 */
export function useBriefAutosave({
  token,
  countryCode,
  onBrief,
  onSettled,
}: {
  token: string
  countryCode: string
  onBrief: (b: BriefView) => void
  /** This much is stored, or was refused: stop showing it as her unsaved pick. */
  onSettled: (patch: SaveBriefInput) => void
}) {
  const waiting = useRef<BriefPatch | null>(null)
  const sending = useRef<BriefPatch | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const running = useRef<Promise<void> | null>(null)
  const retry = useRef(RETRY_FIRST)
  const closed = useRef(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const cb = useRef({ onBrief, onSettled })
  cb.current = { onBrief, onSettled }

  /** Everything still waiting. False when something was refused or did not arrive. */
  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    while (running.current) await running.current
    const patch = waiting.current
    if (!patch) return true
    waiting.current = null
    sending.current = patch
    setSaving(true)
    let ok = false
    running.current = savePatch(patch, (p) => saveBrief(token, countryCode, p)).then((res) => {
      running.current = null
      sending.current = null
      if (res.lost) {
        // A newer choice of hers wins over the one that did not arrive.
        waiting.current = mergePatches(res.lost, waiting.current ?? {})
        if (!closed.current && !timer.current) timer.current = setTimeout(flush, retry.current)
        retry.current = Math.min(retry.current * 2, RETRY_LONGEST)
      } else retry.current = RETRY_FIRST
      const lost = new Set(res.lost ? splitPatch(res.lost).map((p) => JSON.stringify(p)) : [])
      const settled = splitPatch(patch).filter((p) => !lost.has(JSON.stringify(p)))
      cb.current.onSettled(settled.reduce(mergePatches, {}))
      if (res.brief) cb.current.onBrief(res.brief)
      setError(res.error && res.refused.length ? res.error : res.lost ? LOST : null)
      ok = !res.lost && !res.refused.length
    })
    await running.current
    // Still "saving" only while a change is on its way.
    setSaving(!!timer.current)
    return ok
  }, [token, countryCode])

  const queue = useCallback(
    (patch: BriefPatch, delay = 600) => {
      waiting.current = mergePatches(waiting.current ?? {}, patch)
      setSaving(true)
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(flush, delay)
    },
    [flush]
  )

  /** Her choices first, then "send": a brief that is not complete yet keeps what she chose. */
  const submit = useCallback(
    async (patch: BriefPatch & { selected_option_ids: string[]; price_version?: string }): Promise<boolean> => {
      const { selected_option_ids, price_version, ...choices } = patch
      waiting.current = mergePatches(waiting.current ?? {}, choices)
      if (!(await flush())) return false
      setSaving(true)
      const res = await saveBrief(token, countryCode, { selected_option_ids, price_version, submit: true }).catch(() => null)
      setSaving(false)
      if (!res?.brief) {
        setError((res?.refused && res.error) || LOST_SEND)
        return false
      }
      setError(null)
      cb.current.onBrief(res.brief)
      return true
    },
    [flush, token, countryCode]
  )

  // Closing the page or going elsewhere: what she just changed is still sent.
  useEffect(() => {
    const leave = () => {
      if (!sending.current && !waiting.current) return
      const patch = mergePatches(sending.current ?? {}, waiting.current ?? {})
      const body = new Blob([JSON.stringify({ country: countryCode, patch })], { type: "application/json" })
      navigator.sendBeacon?.(`/api/briefs/${encodeURIComponent(token)}/save`, body)
    }
    closed.current = false
    window.addEventListener("pagehide", leave)
    return () => {
      window.removeEventListener("pagehide", leave)
      closed.current = true
      void flush()
    }
  }, [flush, token, countryCode])

  return { queue, flush, submit, saving, error }
}

const LOST_SEND = "Your choices are saved, but we could not send them just now. Check your connection and press the button again."
