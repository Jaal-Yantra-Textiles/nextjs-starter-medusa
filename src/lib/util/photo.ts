/**
 * Getting a buyer's photo from their phone to us (#2984, and the brief).
 *
 * Three things went wrong with the plain "send the file" way:
 *  - Safari hands over a file that turns EMPTY once the input is cleared, so
 *    the bytes are copied the moment they are picked.
 *  - A phone photo is 4 to 12 MB and the shop's server takes 4.5 MB per
 *    upload, so photos are made smaller in the browser first.
 *  - An iPhone photo can be HEIC, which most browsers cannot show. Where the
 *    browser can open it (Safari can), it is saved as JPEG.
 */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024
export const LONGEST_SIDE = 2400
/** Below this, and in a type every browser shows, a photo is left as it is. */
const SMALL_ENOUGH = 1.5 * 1024 * 1024
const SHOWN_EVERYWHERE = ["image/jpeg", "image/png", "image/webp", "image/gif"]

/** An error whose message is written for the buyer. */
export class PhotoProblem extends Error {}

const MB = (n: number) => `${Math.round((n / 1024 / 1024) * 10) / 10} MB`

/** PURE: the type, also when the browser gives none (HEIC on Windows and Android). */
export function fileKind(file: { type?: string; name: string }): "pdf" | "image" | "other" {
  const type = (file.type || "").toLowerCase()
  if (type === "application/pdf" || (!type && /\.pdf$/i.test(file.name))) return "pdf"
  if (type.startsWith("image/") && type !== "image/svg+xml") return "image"
  if (!type && /\.(jpe?g|png|webp|gif|hei[cf]|avif)$/i.test(file.name)) return "image"
  return "other"
}

/** PURE: width and height that fit `max`, keeping the shape. Never larger. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height, 1))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** PURE: may it go as it is? */
export const sendAsIs = (file: { type?: string; size: number }): boolean =>
  SHOWN_EVERYWHERE.includes((file.type || "").toLowerCase()) && file.size <= SMALL_ENOUGH

export const jpegName = (name: string) => `${name.replace(/\.[^.]*$/, "") || "photo"}.jpg`

/** Copy the bytes NOW. Call it before the input is cleared. */
export async function copyPicked(list: FileList | File[] | null): Promise<File[]> {
  return Promise.all(
    Array.from(list ?? []).map(async (f) => {
      const bytes = await f.arrayBuffer().catch(() => new ArrayBuffer(0))
      return new File([bytes], f.name || "photo", { type: f.type })
    })
  )
}

async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; done: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const b = await createImageBitmap(file, { imageOrientation: "from-image" })
      return { source: b, width: b.width, height: b.height, done: () => b.close() }
    } catch {
      // Safari opens some photos only through an <img>.
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, done: () => URL.revokeObjectURL(url) }
  } catch {
    URL.revokeObjectURL(url)
    throw new PhotoProblem(`${file.name} can't be opened here. Save it as JPG or PNG and pick it again.`)
  }
}

async function toJpeg(file: File): Promise<File> {
  const photo = await decode(file)
  try {
    for (const [side, quality] of [[LONGEST_SIDE, 0.85], [1800, 0.8], [1200, 0.7]] as const) {
      const { width, height } = fitWithin(photo.width, photo.height, side)
      const canvas = document.createElement("canvas")
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext("2d")
      if (!ctx) break
      // A see-through PNG would turn black.
      ctx.fillStyle = "#fff"
      ctx.fillRect(0, 0, width, height)
      ctx.drawImage(photo.source, 0, 0, width, height)
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality))
      if (blob && blob.size && blob.size <= MAX_UPLOAD_BYTES) return new File([blob], jpegName(file.name), { type: "image/jpeg" })
    }
  } finally {
    photo.done()
  }
  throw new PhotoProblem(`${file.name} is too large to send. Pick a smaller photo.`)
}

/** What to upload for a picked file. Throws `PhotoProblem` with words for the buyer. */
export async function readyToSend(file: File, { svg = false } = {}): Promise<File> {
  if (!file.size) throw new PhotoProblem(`${file.name} came through empty. Please pick it again.`)
  // A drawing for a brief: sent as it is.
  if (svg && file.type === "image/svg+xml" && file.size <= MAX_UPLOAD_BYTES) return file
  const kind = fileKind(file)
  if (kind === "other") throw new PhotoProblem(`${file.name} is not a photo or a PDF.`)
  if (kind === "pdf") {
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new PhotoProblem(`${file.name} is ${MB(file.size)}. PDFs can be up to ${MB(MAX_UPLOAD_BYTES)}.`)
    }
    return file.type ? file : new File([file], file.name, { type: "application/pdf" })
  }
  return sendAsIs(file) ? file : toJpeg(file)
}
