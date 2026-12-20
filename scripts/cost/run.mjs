// Idle cost schedule for one document: no input, segments with diagnostic switches.
// Called from an ego-browser round with a configured page and a scripts/cost build.
// Each segment settles before recording so a switch change (shadow map rebuild,
// shader recompile) is not counted. Base segments alternate with switch segments.
const pause = ms => new Promise(resolve => setTimeout(resolve, ms))

export const COUNT = [{ name: 'base', set: {}, ms: 8000 }]
export const ABLATE = ({ desktop, veg }) => {
  const steps = [
    ['freeze', { shadow: 'freeze' }],
    ['map512', { mapSize: 512 }],
    ['noshadow', { mapSize: 0 }],
    ...(veg?.length ? [['noveg', { hide: veg }]] : []),
    ...(desktop ? [['noao', { ao: false }]] : []),
  ]
  return [{ name: 'base', set: {}, ms: 5000 },
    ...steps.flatMap(([name, set]) => [{ name, set, ms: 5000 }, { name: 'base', set: {}, ms: 5000 }])]
}

// AO quality levels against the build value (desktop only), paired like ABLATE.
export const AO_LEVELS = [{ name: 'base', set: {}, ms: 5000 },
  ...['Low', 'Performance'].flatMap(q => [{ name: q.toLowerCase(), set: { aoQuality: q }, ms: 5000 }, { name: 'base', set: {}, ms: 5000 }])]

function schedule({ segments, settle }) {
  const start = window.__iren.begin().start
  window.__cost.begin(null)
  window.irenCost = null
  const applied = []
  let i = 0
  const next = () => {
    if (i === segments.length) {
      window.__cost.set({})
      const frames = window.__iren.end().frames
      const cost = window.__cost.end()
      window.irenCost = { start, frames, cost: cost.frames, applied, visible: !document.hidden }
      return
    }
    const s = segments[i++]
    window.__cost.mark(null)
    applied.push({ name: s.name, t: performance.now(), applied: window.__cost.set(s.set) })
    setTimeout(() => {
      const from = performance.now()
      window.__cost.mark(s.name + '#' + (i - 1))
      setTimeout(() => { applied.at(-1).from = from; applied.at(-1).to = performance.now(); next() }, s.ms)
    }, settle)
  }
  next()
  return { start, total: segments.reduce((n, s) => n + s.ms + settle, 0) }
}

export async function idleCost(page, { segments, settle = 1500, timeout = 180_000 }) {
  const { start, total } = await page.evaluate(schedule, { segments, settle })
  const deadline = Date.now() + timeout
  while (!await page.evaluate(() => !!window.irenCost)) {
    if (Date.now() >= deadline) throw Error('Cost plan did not finish')
    await pause(500)
  }
  const record = await page.evaluate(() => { const r = window.irenCost; delete window.irenCost; return r })
  if (!record.visible) throw Error('Document hidden during plan')
  const inventory = await page.evaluate(() => window.__cost.inventory())
  return { ...record, start, total, inventory }
}
