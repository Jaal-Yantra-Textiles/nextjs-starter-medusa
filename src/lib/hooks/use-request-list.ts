"use client"

import { useCallback, useSyncExternalStore } from "react"

import { RequestLine, readList } from "@lib/util/request-list"

/**
 * The request list and the requests sent from this browser (#2984), in
 * localStorage: they survive a reload and stay with this shop's address.
 */
const LIST = "buying_request_list"
const SENT = "buying_request_sent"
/** What was typed on the request page, for this tab only. */
export const REQUEST_DRAFT = "buying_request_draft"
const CHANGED = "buying-request-changed"

const read = (key: string): string => {
  try {
    return window.localStorage.getItem(key) ?? ""
  } catch {
    return ""
  }
}
const write = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Storage is full or blocked: the page still works until it is reloaded.
  }
  window.dispatchEvent(new Event(CHANGED))
}

const subscribe = (cb: () => void) => {
  window.addEventListener(CHANGED, cb)
  window.addEventListener("storage", cb)
  return () => {
    window.removeEventListener(CHANGED, cb)
    window.removeEventListener("storage", cb)
  }
}

let cache: { raw: string; list: RequestLine[] } = { raw: "", list: [] }
const listNow = (): RequestLine[] => {
  const raw = read(LIST)
  if (raw !== cache.raw) cache = { raw, list: readList(raw) }
  return cache.list
}
const NONE: RequestLine[] = []

export function useRequestList() {
  const list = useSyncExternalStore(subscribe, listNow, () => NONE)
  const setList = useCallback((next: RequestLine[] | ((now: RequestLine[]) => RequestLine[])) => {
    write(LIST, JSON.stringify(typeof next === "function" ? next(listNow()) : next))
  }, [])
  return { list, setList }
}

/** Request id → its token, newest last. The token is what opens the status page. */
export type SentRequest = { id: string; token: string }

export const sentRequests = (): SentRequest[] => {
  try {
    const rows = JSON.parse(read(SENT) || "[]")
    return Array.isArray(rows) ? rows.filter((r) => typeof r?.id === "string" && typeof r?.token === "string") : []
  } catch {
    return []
  }
}

export const rememberSent = (r: SentRequest) =>
  write(SENT, JSON.stringify([...sentRequests().filter((x) => x.id !== r.id), r].slice(-20)))
