"use client"

import { DatePicker, Text } from "@medusajs/ui"
import { useState } from "react"

import type { BriefFile, BriefQuestion, BriefView } from "@lib/data/briefs"
import { dayText, readDay } from "@lib/util/brief-date"
import FileDrop from "@modules/common/components/file-drop"
import { ChoiceOptions, ColoursField } from "./answer-fields"

/** One question of the brief, whatever its kind. */
export function QuestionField({
  q,
  value,
  quantity,
  disabled,
  onChange,
  upload,
}: {
  q: BriefQuestion
  value: unknown
  /** Her quantity answer: the colours are counted against it. */
  quantity: unknown
  disabled: boolean
  onChange: (v: unknown) => void
  upload: { token: string; countryCode: string; onUploaded: (b: BriefView) => void }
}) {
  if (q.kind === "file") {
    return <FileField q={q} files={(Array.isArray(value) ? value : []) as BriefFile[]} disabled={disabled} onChange={onChange} upload={upload} />
  }
  if (q.kind === "colours") {
    return <ColoursField q={q} value={value} quantity={quantity} disabled={disabled} onChange={onChange} />
  }
  const id = `q-${q.key}`
  const input = "w-full rounded-md border border-ui-border-base bg-ui-bg-field px-3 py-2 text-base-regular disabled:opacity-70"
  const help = q.help ? <Text className="text-small-regular text-ui-fg-muted">{q.help}</Text> : null
  const star = q.required ? <span className="text-ui-fg-error"> *</span> : null

  if (q.kind === "multi_choice" || q.kind === "choice") {
    return (
      <fieldset className="flex flex-col gap-1">
        <legend className="text-base-semi mb-1">
          {q.label}
          {star}
        </legend>
        {help}
        <ChoiceOptions q={q} value={value} disabled={disabled} onChange={onChange} />
      </fieldset>
    )
  }

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-base-semi">
        {q.label}
        {star}
      </label>
      {help}
      {q.kind === "long_text" ? (
        <textarea id={id} rows={3} className={input} disabled={disabled} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />
      ) : q.kind === "boolean" ? (
        <input id={id} type="checkbox" disabled={disabled} checked={value === true} onChange={(e) => onChange(e.target.checked)} />
      ) : q.kind === "date" ? (
        <DateField label={q.label} value={value} disabled={disabled} onChange={onChange} />
      ) : (
        <input
          id={id}
          className={input}
          disabled={disabled}
          type={q.kind === "number" ? "number" : q.kind === "link" ? "url" : "text"}
          min={q.kind === "number" ? 1 : undefined}
          value={String(value ?? "")}
          onChange={(e) => onChange(q.kind === "number" && e.target.value !== "" ? Number(e.target.value) : e.target.value)}
        />
      )}
    </div>
  )
}

/** Medusa's calendar. While she types a year ("2", "20", "202") the day is still in the past: kept here, not saved. */
function DateField({ label, value, disabled, onChange }: { label: string; value: unknown; disabled: boolean; onChange: (v: unknown) => void }) {
  const [day, setDay] = useState<Date | null>(() => readDay(value))
  const [today] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), now.getDate())
  })
  return (
    <DatePicker
      aria-label={label}
      value={day}
      minValue={today}
      isDisabled={disabled}
      onChange={(next) => {
        setDay(next)
        if (!next) onChange(null)
        else if (next >= today) onChange(dayText(next))
      }}
    />
  )
}

/** Uploads go straight to the backend (via /api), one file at a time; removal is saved on Next. */
function FileField({
  q,
  files,
  disabled,
  onChange,
  upload,
}: {
  q: BriefQuestion
  files: BriefFile[]
  disabled: boolean
  onChange: (v: unknown) => void
  upload: { token: string; countryCode: string; onUploaded: (b: BriefView) => void }
}) {
  const send = async (file: File): Promise<string | null> => {
    const fd = new FormData()
    fd.append("file", file)
    fd.append("question_key", q.key)
    fd.append("country", upload.countryCode)
    try {
      const res = await fetch(`/api/briefs/${encodeURIComponent(upload.token)}/files`, { method: "POST", body: fd })
      const json: any = await res.json()
      if (!res.ok || !json.brief) return json.message || `Could not upload ${file.name}.`
      upload.onUploaded(json.brief as BriefView)
      return null
    } catch {
      return `Could not upload ${file.name}.`
    }
  }

  return (
    <div className="flex flex-col gap-1" data-testid="brief-file-field">
      <span className="text-base-semi">
        {q.label}
        {q.required ? <span className="text-ui-fg-error"> *</span> : null}
      </span>
      {q.help && <Text className="text-small-regular text-ui-fg-muted">{q.help}</Text>}
      <FileDrop
        files={files}
        disabled={disabled}
        max={10}
        svg
        onFile={send}
        onRemove={(f) => onChange(files.filter((x) => x.url !== f.url))}
        testId="brief-file"
      />
    </div>
  )
}
