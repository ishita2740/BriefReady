const buckets = new Map<string, number[]>()

/**
 * Best-effort in-memory limiter. Enough to stop a runaway tab or casual abuse
 * of the AI endpoint; a shared store would be needed for strict guarantees.
 */
export function checkRateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now()
  const recent = (buckets.get(key) ?? []).filter((timestamp) => now - timestamp < windowMs)

  if (recent.length >= limit) {
    buckets.set(key, recent)
    return { allowed: false as const, retryAfterSeconds: Math.ceil((windowMs - (now - recent[0])) / 1000) }
  }

  recent.push(now)
  buckets.set(key, recent)

  if (buckets.size > 2000) {
    for (const [bucketKey, hits] of buckets) {
      if (hits.every((timestamp) => now - timestamp >= windowMs)) buckets.delete(bucketKey)
    }
  }

  return { allowed: true as const, retryAfterSeconds: 0 }
}
