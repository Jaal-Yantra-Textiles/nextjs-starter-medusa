"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"

/**
 * Photos open large in one modal, from anywhere on the brief page: the style
 * gallery, a workshop's past work, sample photos in the updates.
 */
type OpenLightbox = (photos: string[], index?: number, label?: string | null) => void

const LightboxContext = createContext<OpenLightbox>(() => {})

export const useLightbox = () => useContext(LightboxContext)

type State = { photos: string[]; index: number; label: string | null }

export function LightboxProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State | null>(null)
  const open = useCallback<OpenLightbox>((photos, index = 0, label = null) => {
    if (!photos.length) return
    setState({ photos, index: Math.min(Math.max(index, 0), photos.length - 1), label })
  }, [])
  return (
    <LightboxContext.Provider value={open}>
      {children}
      {state && (
        <Lightbox
          {...state}
          onIndex={(i) => setState((s) => (s ? { ...s, index: i } : s))}
          onClose={() => setState(null)}
        />
      )}
    </LightboxContext.Provider>
  )
}

function Lightbox({
  photos,
  index,
  label,
  onIndex,
  onClose,
}: State & { onIndex: (i: number) => void; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const n = photos.length
  const prev = () => onIndex((index + n - 1) % n)
  const next = () => onIndex((index + 1) % n)

  // Focus, scroll lock and focus return: once per open.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    closeRef.current?.focus()
    return () => {
      document.body.style.overflow = overflow
      before?.focus?.()
    }
  }, [])

  // Keys only while the modal is open.
  const keys = useRef({ prev, next, onClose })
  keys.current = { prev, next, onClose }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") keys.current.onClose()
      else if (e.key === "ArrowLeft") keys.current.prev()
      else if (e.key === "ArrowRight") keys.current.next()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const arrow =
    "no-theme-radius h-12 w-12 shrink-0 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label ? `Photos: ${label}` : "Photos"}
      className="fixed inset-0 z-[100] bg-black/85 flex flex-col"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      data-lenis-prevent
      data-testid="brief-lightbox"
    >
      <div className="flex items-center justify-between gap-4 px-4 py-3 text-white">
        <span className="text-small-regular">
          {label ? `${label} · ` : ""}
          {index + 1} of {n}
        </span>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="no-theme-radius h-11 w-11 rounded-full bg-white text-black flex items-center justify-center"
          data-testid="lightbox-close"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <div
        className="flex-1 min-h-0 flex items-center justify-center gap-3 px-3 pb-6"
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        {n > 1 && (
          <button type="button" onClick={prev} aria-label="Previous photo" className={arrow}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photos[index]}
          alt={label ? `${label}, photo ${index + 1}` : `Photo ${index + 1}`}
          className="max-h-full max-w-full min-w-0 object-contain rounded-md"
          data-testid="lightbox-image"
        />
        {n > 1 && (
          <button type="button" onClick={next} aria-label="Next photo" className={arrow}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
        )}
      </div>
    </div>
  )
}
