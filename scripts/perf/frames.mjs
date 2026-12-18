const mean = values => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null

// The same presentation opportunity can receive multiple submissions.
// Keep the final values for that tick and include empty seconds in the minimum.
export function frameStats(rows, start, duration = 30_000) {
  const ticks = new Map()
  for (const f of rows) {
    if (!Number.isFinite(f.tick) || f.t < start || f.t >= start + duration) continue
    ticks.set(f.tick, f)
  }
  const frames = [...ticks.values()]
  if (frames.length < 2) return null
  const seconds = Array(Math.floor(duration / 1000)).fill(0)
  frames.forEach(f => {
    const bin = Math.floor((f.t - start) / 1000)
    if (bin < seconds.length) seconds[bin]++
  })
  const min = Math.min(...seconds)
  const intervals = frames.slice(1).map((f, i) => f.t - frames[i].t).sort((a, b) => a - b)
  const metrics = {}
  for (const metric of ['calls', 'triangles', 'ms']) {
    const values = frames.map(f => f[metric])
    const shadows = frames.map(f => f.shadow?.[metric])
    if (values.every(Number.isFinite) && shadows.every(Number.isFinite)) {
      metrics[metric] = { total: mean(values), shadow: mean(shadows), other: mean(values) - mean(shadows) }
    }
  }
  return { frames: frames.length, fps: frames.length * 1000 / duration,
    p95: intervals[Math.ceil(intervals.length * 0.95) - 1], longest: intervals.at(-1),
    slowest: { second: seconds.indexOf(min), fps: min }, metrics }
}

export function drop(before, after) {
  return before?.fps > 0 && Number.isFinite(after?.fps) ? 100 * (1 - after.fps / before.fps) : null
}
