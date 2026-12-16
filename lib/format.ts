/** "16 Dec 2026, 17:40" in the reader's locale. */
export function formatTimestamp(at: number) {
  return new Date(at).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  })
}
