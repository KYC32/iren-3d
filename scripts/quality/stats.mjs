// Offline summaries for scripts/quality/interaction.mjs records. Pure functions.
// Frame rows come from the pinned PART 02 probe (1b57750 scripts/perf/probe.js):
// one row per completed main render with { t, tick, calls, triangles, shadow }.

const mean = values => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null

// Same rules as 1b57750 scripts/perf/frames.mjs: the last row of a tick wins,
// empty seconds count toward the minimum, intervals are between distinct ticks.
export function windowStats(frames, start, duration) {
  const ticks = new Map()
  for (const f of frames) {
    if (!Number.isFinite(f.tick) || f.t < start || f.t >= start + duration) continue
    ticks.set(f.tick, f)
  }
  const rows = [...ticks.values()]
  if (rows.length < 2) return null
  const seconds = Array(Math.max(1, Math.floor(duration / 1000))).fill(0)
  for (const f of rows) {
    const bin = Math.floor((f.t - start) / 1000)
    if (bin < seconds.length) seconds[bin]++
  }
  const intervals = rows.slice(1).map((f, i) => f.t - rows[i].t).sort((a, b) => a - b)
  const metric = key => {
    const all = rows.map(f => f[key]), shadow = rows.map(f => f.shadow?.[key])
    return all.every(Number.isFinite) && shadow.every(Number.isFinite)
      ? { total: mean(all), shadow: mean(shadow) } : null
  }
  return {
    frames: rows.length, fps: rows.length * 1000 / duration,
    p95: intervals[Math.ceil(intervals.length * 0.95) - 1], longest: intervals.at(-1),
    slowest: Math.min(...seconds), calls: metric('calls'), triangles: metric('triangles'),
    pixels: mean(rows.map(f => f.width * f.height).filter(Number.isFinite)),
  }
}

// Joins the quality probe renders to PART 02 frames by animation tick.
export function annotate(frames, renders) {
  const byTick = new Map()
  for (const r of renders) {
    const slot = byTick.get(r.tick) ?? { main: null, depth: false }
    if (r.kind === 'main') slot.main = r
    if (r.kind === 'depth') slot.depth = true
    byTick.set(r.tick, slot)
  }
  return frames.map(f => {
    const slot = byTick.get(f.tick)
    return { ...f, dpr: slot?.main?.dpr ?? null, width: slot?.main?.width ?? null,
      height: slot?.main?.height ?? null, ao: slot ? slot.depth : null,
      shadowDrawn: (f.shadow?.calls ?? 0) > 0, shadowAuto: slot?.main?.shadowAuto ?? null }
  })
}

// Interaction ends at controlend. A wheel burst ends WHEEL_GAP ms after its last event.
export const WHEEL_GAP = 250
export function releases(events) {
  const out = []
  const sorted = [...events].sort((a, b) => a.t - b.t)
  let wheelLast = null
  const flushWheel = () => {
    if (wheelLast !== null) out.push({ source: 'wheel', t: wheelLast + WHEEL_GAP })
    wheelLast = null
  }
  for (const e of sorted) {
    if (wheelLast !== null && e.t - wheelLast > WHEEL_GAP) flushWheel()
    if (e.type === 'controlend') out.push({ source: 'pointer', t: e.t })
    if (e.type === 'wheel') wheelLast = e.t
  }
  flushWheel()
  out.sort((a, b) => a.t - b.t)
  for (const r of out) r.rest = sorted.find(e => e.type === 'rest' && e.t >= r.t)?.t ?? null
  return out
}

// Full quality is what the idle frames before the first input showed.
export function reference(frames, before) {
  const idle = frames.filter(f => f.t < before && f.dpr !== null)
  if (!idle.length) return null
  const last = idle.at(-1)
  return { dpr: last.dpr, width: last.width, height: last.height, ao: last.ao,
    shadow: idle.some(f => f.shadowDrawn) }
}

export const matches = (f, ref) => f.dpr === ref.dpr && f.width === ref.width &&
  f.height === ref.height && (!ref.ao || f.ao === true) && (!ref.shadow || f.shadowDrawn)

// Milliseconds from release to the first frame at full quality, or null within limit.
export function restoreLatency(frames, release, ref, limit = 2000) {
  const hit = frames.find(f => f.t >= release && f.t <= release + limit && matches(f, ref))
  return hit ? hit.t - release : null
}

// Frames inside [from, to) that did not show full quality.
export function reduced(frames, from, to, ref) {
  return frames.filter(f => f.t >= from && f.t < to && !matches(f, ref)).length
}

// Frames inside [from, to) that redrew the shadow map.
export function shadowFrames(frames, from, to) {
  return frames.filter(f => f.t >= from && f.t < to && f.shadowDrawn).length
}

// Milliseconds from release to the first frame that redrew the shadow map, or null within limit.
export function firstShadow(frames, release, limit = 2000) {
  const hit = frames.find(f => f.t >= release && f.t <= release + limit && f.shadowDrawn)
  return hit ? hit.t - release : null
}

export function summarize({ frames: raw, renders, events, marks }) {
  const frames = annotate(raw, renders)
  const first = marks.find(m => m.type === 'down')
  const ref = first && reference(frames, first.t)
  const longDrag = marks.find(m => m.type === 'up' && m.phase === 'long')
  const ends = releases(events)
  const latency = ends.map(r => ({ ...r, latency: ref ? restoreLatency(frames, r.t, ref) : null,
    shadowAfter: firstShadow(frames, r.t), restAfter: r.rest === null ? null : r.rest - r.t }))
  const idleStart = longDrag?.t
  // 유휴 창: 긴 드래그를 놓고 0.5초 뒤부터 5초 또는 다음 누름 중 먼저 오는 시점까지 (다음 조작의 프레임을 넣지 않음)
  const nextDown = idleStart ? marks.find(m => m.type === 'down' && m.t > idleStart) : null
  const idleEnd = idleStart ? Math.min(idleStart + 5000, nextDown?.t ?? Infinity) : null
  return {
    reference: ref,
    drag: first && longDrag ? windowStats(frames, first.t, longDrag.t - first.t) : null,
    dragReduced: first && longDrag && ref ? reduced(frames, first.t, longDrag.t, ref) : null,
    dragShadowFrames: first && longDrag ? shadowFrames(frames, first.t, longDrag.t) : null,
    idle: idleStart ? windowStats(frames, idleStart + 500, idleEnd - idleStart - 500) : null,
    idleReduced: idleStart && ref ? reduced(frames, idleStart + 500, idleEnd, ref) : null,
    releases: latency,
    controls: events.filter(e => e.type === 'controlstart').length,
  }
}
