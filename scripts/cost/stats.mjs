// Summaries for scripts/cost/run.mjs records. Pure functions, no I/O.
// A segment is "name#index". Each switch segment is compared with the mean of
// the base segments directly before and after it (paired ablation).
const mean = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null
const pct = (xs, p) => {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(s.length * p))]
}
const r2 = x => x === null ? null : Math.round(x * 100) / 100

export function segmentOf(record) {
  const bySegment = new Map()
  for (const f of record.cost) {
    if (!f.segment) continue
    if (!bySegment.has(f.segment)) bySegment.set(f.segment, [])
    bySegment.get(f.segment).push(f)
  }
  return bySegment
}

// One segment: frame interval from PART 02 rows whose tick belongs to it,
// pass/shadow/useFrame means per frame from cost rows.
export function summarizeSegment(frames, ticks, part02) {
  const rows = part02.filter(r => ticks.has(r.tick)).sort((a, b) => a.t - b.t)
  const gaps = rows.slice(1).map((r, i) => r.t - rows[i].t)
  const pass = {}
  for (const f of frames) for (const [kind, p] of Object.entries(f.pass)) {
    const a = pass[kind] ??= { calls: 0, triangles: 0, ms: 0 }
    a.calls += p.calls; a.triangles += p.triangles; a.ms += p.ms
  }
  // GPU ms per pass: mean over frames whose queries all came back and were not disjoint.
  const timed = frames.filter(f => f.gpu && Object.keys(f.gpu).length && !f.gpuDisjoint)
  const gpu = {}
  for (const f of timed) for (const [kind, ms] of Object.entries(f.gpu)) gpu[kind] = (gpu[kind] ?? 0) + ms
  const gpuRaw = timed.length ? Object.values(gpu).reduce((a, b) => a + b, 0) / timed.length : null
  for (const k of Object.keys(gpu)) gpu[k] = r2(gpu[k] / timed.length)
  const passMs = Object.values(pass).reduce((a, p) => a + p.ms, 0) / frames.length
  for (const a of Object.values(pass)) for (const k of ['calls', 'triangles', 'ms']) a[k] = r2(a[k] / frames.length)
  const fx = {}
  for (const f of frames) for (const [label, ms] of Object.entries(f.fx)) fx[label] = (fx[label] ?? 0) + ms
  const fxRaw = Object.values(fx).reduce((a, b) => a + b, 0) / frames.length
  for (const k of Object.keys(fx)) fx[k] = r2(fx[k] / frames.length)
  const fxTotal = r2(fxRaw)
  const shadowMs = mean(frames.map(f => f.shadow.ms))
  const shadow = {
    calls: r2(mean(frames.map(f => f.shadow.calls))), triangles: r2(mean(frames.map(f => f.shadow.triangles))),
    ms: r2(shadowMs),
  }
  return {
    frames: frames.length,
    fps: gaps.length ? r2(1000 * gaps.length / (rows.at(-1).t - rows[0].t)) : null,
    gapP50: r2(pct(gaps, 0.5)), gapP95: r2(pct(gaps, 0.95)),
    cpuMs: r2(passMs + shadowMs + fxRaw), shadow, pass, fx, fxTotal,
    gpuFrames: timed.length, gpu, gpuMs: r2(gpuRaw),
  }
}

export function summarize(record) {
  const bySegment = segmentOf(record)
  const segments = [...bySegment].map(([key, frames]) => ({
    key, name: key.split('#')[0], index: Number(key.split('#')[1]),
    ...summarizeSegment(frames, new Set(frames.map(f => f.tick)), record.frames),
  })).sort((a, b) => a.index - b.index)
  const metric = s => ({ cpuMs: s.cpuMs, shadowMs: s.shadow.ms, shadowCalls: s.shadow.calls,
    shadowTriangles: s.shadow.triangles, mainCalls: s.pass.main?.calls ?? 0, mainTriangles: s.pass.main?.triangles ?? 0,
    aoMs: (s.pass.depth?.ms ?? 0) + (s.pass.offscreen?.ms ?? 0) + (s.pass.composite?.ms ?? 0), gapP95: s.gapP95,
    gpuMs: s.gpuMs, gpuShadow: s.gpu.shadow ?? (s.gpuMs === null ? null : 0), gpuMain: s.gpu.main ?? null,
    gpuAo: s.gpuMs === null ? null : r2((s.gpu.depth ?? 0) + (s.gpu.offscreen ?? 0) + (s.gpu.composite ?? 0)) })
  const ablations = segments.filter(s => s.name !== 'base').map(s => {
    const near = segments.filter(b => b.name === 'base' && Math.abs(b.index - s.index) === 1)
    const m = metric(s), base = {}
    for (const k of Object.keys(m)) base[k] = r2(mean(near.map(b => metric(b)[k]).filter(v => v !== null)))
    const delta = {}
    for (const k of Object.keys(m)) delta[k] = m[k] === null || base[k] === null ? null : r2(m[k] - base[k])
    return { name: s.name, index: s.index, bases: near.map(b => b.index), value: m, base, delta }
  })
  return { segments, ablations }
}
