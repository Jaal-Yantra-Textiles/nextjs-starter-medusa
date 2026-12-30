"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import { saveBrief, type BriefView, type SaveBriefInput } from "@lib/data/briefs"

const LOST = "Could not save just now. Check your connection and try again; nothing you chose is lost."

const merge = (a: SaveBriefInput, b: SaveBriefInput): SaveBriefInput => ({
  answers: { ...a.answers, ...b.answers },
  step_choices: { ...a.step_choices, ...b.step_choices },
  step_included: { ...a.step_included, ...b.step_included },
  part_quantities: { ...a.part_quantities, ...b.part_quantities },
})

/**
 * Saves her choices shortly after she makes them, one request at a time, so an
 * older answer can never land after a newer one. The boxes stay usable.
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
  const waiting = useRef<SaveBriefInput | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const running = useRef<Promise<void> | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const cb = useRef({ onBrief, onSettled })
  cb.current = { onBrief, onSettled }

  const send = useCallback(
    async (patch: SaveBriefInput): Promise<boolean> => {
      let res: Awaited<ReturnType<typeof saveBrief>>
      try {
        res = await saveBrief(token, countryCode, patch)
      } catch {
        // Not reached: keep it, and send it with the next one.
        waiting.current = merge(patch, waiting.current ?? {})
        setError(LOST)
        return false
      }
      cb.current.onSettled(patch)
      if (res.error || !res.brief) {
        setError(res.error ?? LOST)
        return false
      }
      setError(null)
      cb.current.onBrief(res.brief)
      return true
    },
    [token, countryCode]
  )

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    while (running.current) await running.current
    const patch = waiting.current
    if (!patch) return
    waiting.current = null
    setSaving(true)
    running.current = send(patch).then(() => {
      running.current = null
    })
    await running.current
    // Still "saving" only while a newer change is on its way.
    setSaving(!!timer.current)
  }, [send])

  const queue = useCallback(
    (patch: SaveBriefInput, delay = 600) => {
      waiting.current = merge(waiting.current ?? {}, patch)
      setSaving(true)
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(flush, delay)
    },
    [flush]
  )

  /** The last save: everything still waiting goes with it. */
  const submit = useCallback(
    async (patch: SaveBriefInput): Promise<boolean> => {
      if (timer.current) clearTimeout(timer.current)
      timer.current = null
      setSaving(true)
      while (running.current) await running.current
      const all = { ...merge(waiting.current ?? {}, patch), selected_option_ids: patch.selected_option_ids, submit: true }
      waiting.current = null
      let ok = false
      running.current = send(all).then((sent) => {
        ok = sent
        running.current = null
      })
      await running.current
      setSaving(false)
      return ok
    },
    [send]
  )

  // Leaving the page part-way: what she just changed is still sent.
  useEffect(() => () => void flush(), [flush])

  return { queue, flush, submit, saving, error }
}
