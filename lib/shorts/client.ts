"use client"

import { useCallback, useEffect, useState } from "react"
import { useAuth } from "@clerk/nextjs"

import { refreshCredits } from "@/lib/credits-store"
import type { Job, Production } from "@/lib/generation"
import type { Script } from "@/lib/shorts/script"
import type { ShortView } from "@/lib/shorts/view"

export type ChannelStyle = { id: string; name: string; production: Production }

/** The server said no; `code` tells some refusals apart, like missing credits. */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string
  ) {
    super(message)
  }
}

/** Calls one of our routes and returns its JSON, or throws an ApiError. */
export async function api<T>(url: string, init?: { method?: string; body?: unknown }) {
  const response = await fetch(url, {
    method: init?.method ?? "GET",
    headers: init?.body === undefined ? undefined : { "Content-Type": "application/json" },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
  }).catch(() => {
    throw new ApiError("You appear to be offline.", 0)
  })
  if (response.status === 204) return undefined as T
  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new ApiError(
      result.error ?? "Something went wrong. Try again.",
      response.status,
      result.code
    )
  }
  return result as T
}

/** Loads something for the active organization, and reloads it on demand. */
function useOrgResource<T>(url: string | null, pick: (result: unknown) => T) {
  const { isLoaded, orgId } = useAuth()
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<ApiError | null>(null)

  const reload = useCallback(async () => {
    if (!url) return
    try {
      setData(pick(await api(url)))
      setError(null)
    } catch (cause) {
      setError(cause instanceof ApiError ? cause : new ApiError("Could not load.", 0))
    }
    // `pick` is a plain accessor; the url decides what is loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url])

  useEffect(() => {
    if (!isLoaded || !orgId) return
    // Loading on mount is the point of this hook.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload()
  }, [isLoaded, orgId, reload])

  return {
    data,
    error,
    reload,
    setData,
    loading: !isLoaded || (Boolean(orgId) && data === null && error === null),
    signedOut: isLoaded && !orgId,
  }
}

export function useShorts() {
  return useOrgResource("/api/shorts", (result) => (result as { shorts: ShortView[] }).shorts)
}

export function useShort(id: string) {
  return useOrgResource(`/api/shorts/${id}`, (result) => (result as { short: ShortView }).short)
}

export function useStyles() {
  return useOrgResource("/api/styles", (result) => (result as { styles: ChannelStyle[] }).styles)
}

export async function createShort(
  input: Production & { topic: string; angle: string; seconds: number }
) {
  const result = await api<{ id: string }>("/api/shorts", { method: "POST", body: input })
  void refreshCredits()
  return result.id
}

export async function saveShort(
  id: string,
  changes: Partial<Production> & { script?: Script }
) {
  const result = await api<{ short: ShortView }>(`/api/shorts/${id}`, {
    method: "PATCH",
    body: changes,
  })
  return result.short
}

export async function startScript(id: string) {
  const result = await api<{ job: Job }>(`/api/shorts/${id}/script`, { method: "POST" })
  void refreshCredits()
  return result.job
}

export async function startRender(id: string) {
  const result = await api<{ job: Job }>(`/api/shorts/${id}/render`, { method: "POST" })
  void refreshCredits()
  return result.job
}

export function deleteShort(id: string) {
  return api<void>(`/api/shorts/${id}`, { method: "DELETE" })
}

export async function createStyle(input: Production & { name: string }) {
  const result = await api<{ style: ChannelStyle }>("/api/styles", { method: "POST", body: input })
  return result.style
}

export function deleteStyle(id: string) {
  return api<void>(`/api/styles/${id}`, { method: "DELETE" })
}
