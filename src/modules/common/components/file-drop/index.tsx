"use client"

import { Text } from "@medusajs/ui"
import { useState } from "react"

import { PhotoProblem, copyPicked, readyToSend } from "@lib/util/photo"

export type ShownFile = { url: string; name: string; type: string }

/**
 * Pick or drop photos and PDFs, one at a time to `onFile`, ready to send
 * (copied, and made smaller). `onFile` answers with an error for the buyer, or
 * null. Used by the brief and by the buying request page.
 */
export default function FileDrop({
  files,
  disabled,
  max = 10,
  svg = false,
  onFile,
  onRemove,
  testId = "file-drop",
}: {
  files: ShownFile[]
  disabled?: boolean
  max?: number
  /** Also take SVG drawings (a brief does). */
  svg?: boolean
  onFile: (file: File) => Promise<string | null>
  onRemove: (file: ShownFile) => void
  testId?: string
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const blocked = disabled || !!busy || files.length >= max

  const take = async (list: FileList | null, clear?: () => void) => {
    if (!list?.length || blocked) return
    setErrors([])
    setBusy("your files")
    // 🔴 Copy first, clear after: Safari empties the file with the input.
    const picked = await copyPicked(list)
    clear?.()
    const problems: string[] = []
    const room = max - files.length
    if (picked.length > room) problems.push(`Up to ${max} files. The last ${picked.length - room} were left out.`)
    for (const file of picked.slice(0, room)) {
      setBusy(file.name)
      try {
        const problem = await onFile(await readyToSend(file, { svg }))
        if (problem) problems.push(problem)
      } catch (e) {
        problems.push(e instanceof PhotoProblem ? e.message : `Could not add ${file.name}. Please try again.`)
      }
    }
    setErrors(problems)
    setBusy(null)
  }

  return (
    <div className="flex flex-col gap-1">
      <label
        className={`mt-1 flex flex-col items-center justify-center rounded-md border-2 border-dashed border-ui-border-strong px-4 py-6 text-center focus-within:border-ui-border-interactive ${
          blocked ? "opacity-60" : "cursor-pointer hover:border-ui-border-interactive"
        }`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          take(e.dataTransfer.files)
        }}
      >
        <input
          type="file"
          className="sr-only"
          multiple
          accept="image/*,application/pdf"
          disabled={blocked}
          onChange={(e) => {
            const input = e.target
            take(input.files, () => {
              input.value = ""
            })
          }}
          data-testid={`${testId}-input`}
        />
        <Text className="text-ui-fg-base">
          {busy ? `Adding ${busy}…` : files.length >= max ? `${max} files added` : "Drop files here or tap to choose"}
        </Text>
        <Text className="text-small-regular text-ui-fg-muted">Photos of any size, or a PDF up to 4 MB</Text>
      </label>
      <div role="alert">
        {errors.map((e) => (
          <Text key={e} className="text-small-regular text-ui-fg-error">
            {e}
          </Text>
        ))}
      </div>
      {files.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2" data-testid={`${testId}-files`}>
          {files.map((f) => (
            <li key={f.url} className="flex items-center gap-2 rounded-md border border-ui-border-base p-2">
              {f.type.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={f.url} alt="" className="h-10 w-10 rounded object-cover" />
              ) : (
                <span className="flex h-10 w-10 items-center justify-center rounded bg-ui-bg-subtle text-small-semi">PDF</span>
              )}
              <a href={f.url} target="_blank" rel="noreferrer" className="max-w-[12rem] truncate text-small-regular underline">
                {f.name}
              </a>
              {!disabled && (
                <button
                  type="button"
                  aria-label={`Remove ${f.name}`}
                  className="px-1 text-ui-fg-muted hover:text-ui-fg-error"
                  onClick={() => onRemove(f)}
                >
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
