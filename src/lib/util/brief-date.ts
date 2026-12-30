/**
 * A day of a brief ("2027-02-14") to and from the calendar's Date (#2608), in
 * the buyer's own time zone: through UTC, India's midnight is the day before.
 */
export const dayText = (d: Date): string =>
  `${String(d.getFullYear()).padStart(4, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

export const readDay = (value: unknown): Date | null => {
  const m = typeof value === "string" ? /^(\d{4})-(\d{2})-(\d{2})/.exec(value) : null
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return dayText(d) === m[0] ? d : null
}
