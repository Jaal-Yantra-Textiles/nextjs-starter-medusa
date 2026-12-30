/** Saving a brief page piece by piece (#2608). Pure, so it can be tested without a page. */
export type BriefPatch = {
  answers?: Record<string, unknown>
  step_choices?: Record<string, string | null>
  step_included?: Record<string, boolean>
  part_quantities?: Record<string, number>
}

/** `refused`: the server read it and said no. Without it an error means nobody knows, so it must be sent again. */
export type SaveResult<B> = { brief: B | null; error: string | null; refused: boolean }

const KINDS = ["answers", "step_choices", "step_included", "part_quantities"] as const

export const mergePatches = (a: BriefPatch, b: BriefPatch): BriefPatch =>
  Object.fromEntries(KINDS.map((k) => [k, { ...a[k], ...b[k] }]))

/** One patch per thing she changed. */
export const splitPatch = (p: BriefPatch): BriefPatch[] =>
  KINDS.flatMap((k) => Object.entries(p[k] ?? {}).map(([id, v]) => ({ [k]: { [id]: v } })))

/** A 4xx is an answer. Too slow, too many, a 5xx or no answer at all is not. */
export const isRefusal = (status: unknown): boolean => {
  const n = Number(status)
  return n >= 400 && n < 500 && n !== 408 && n !== 425 && n !== 429
}

/**
 * Save everything in one request. When that is refused, save each change by
 * itself, so one wrong answer does not take the others with it. `lost` is what
 * may not have arrived.
 */
export async function savePatch<B>(
  patch: BriefPatch,
  save: (p: BriefPatch) => Promise<SaveResult<B>>
): Promise<{ brief: B | null; error: string | null; refused: BriefPatch[]; lost: BriefPatch | null }> {
  const attempt = (p: BriefPatch) => save(p).catch((): SaveResult<B> => ({ brief: null, error: "", refused: false }))
  const items = splitPatch(patch)
  const all = await attempt(patch)
  if (all.brief) return { brief: all.brief, error: null, refused: [], lost: null }
  if (!all.refused) return { brief: null, error: all.error, refused: [], lost: patch }
  if (items.length < 2) return { brief: null, error: all.error, refused: items, lost: null }

  let brief: B | null = null
  const errors: string[] = []
  const refused: BriefPatch[] = []
  let lost: BriefPatch | null = null
  for (const item of items) {
    const res = await attempt(item)
    if (res.brief) brief = res.brief
    else if (res.refused) {
      refused.push(item)
      if (res.error && !errors.includes(res.error)) errors.push(res.error)
    } else lost = mergePatches(lost ?? {}, item)
  }
  return { brief, error: errors.join(" ") || null, refused, lost }
}
