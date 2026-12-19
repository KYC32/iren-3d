import { appendFileSync } from 'node:fs'
import { completeWorkers, inventory, requests, windows } from './requests.mjs'

export const routes = {
  childress: '/', night: '/#site=childress&surface=3d&sky=night',
  'sweetwater-1': '/#site=sweetwater-1&surface=3d', 'prince-george': '/#site=prince-george&surface=3d',
  kiowa: '/#site=kiowa&surface=3d', hq: '/#hq=1', map: '/#surface=map',
  portfolio: '/#page=portfolio', stock: '/#page=stock', news: '/#page=news', study: '/#page=study',
}
export const profiles = {
  desktop: { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false, rate: 1 },
  m4: { width: 390, height: 844, deviceScaleFactor: 3, mobile: true, rate: 4 },
  m6: { width: 390, height: 844, deviceScaleFactor: 3, mobile: true, rate: 6 },
}
const pause = ms => new Promise(resolve => setTimeout(resolve, ms))

// Keep the same simulated wall-clock origin without freezing elapsed time.
function clock() {
  const Native = Date
  const start = Native.parse('2026-12-18T17:00:00Z')
  class ReplayDate extends Native {
    static now() { return start + Math.floor(performance.now()) }
    constructor(...args) { super(...(args.length ? args : [ReplayDate.now()])) }
  }
  window.Date = new Proxy(ReplayDate, { apply: () => new ReplayDate().toString() })
  performance.setResourceTimingBufferSize(3000)
}

export async function configure(page, profile) {
  const { rate, ...viewport } = profiles[profile]
  await page.cdp('Network.enable')
  await page.cdp('Emulation.setDeviceMetricsOverride', viewport)
  await page.cdp('Emulation.setTouchEmulationEnabled', { enabled: viewport.mobile })
  await page.cdp('Emulation.setCPUThrottlingRate', { rate })
  const { identifier } = await page.cdp('Page.addScriptToEvaluateOnNewDocument', { source: '(' + clock + ')()' })
  return async () => {
    await page.cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier })
    await page.cdp('Network.setCacheDisabled', { cacheDisabled: false })
    await page.cdp('Emulation.setCPUThrottlingRate', { rate: 1 })
    await page.cdp('Emulation.clearDeviceMetricsOverride')
    await page.cdp('Emulation.setTouchEmulationEnabled', { enabled: false })
    await page.goto('about:blank')
  }
}

// Verify the requested route, not just the presence of a canvas. Rendering
// milestones are measured separately from this network/DOM readiness check.
function observe(key) {
  const q = s => document.querySelector(s)
  const paths = performance.getEntriesByType('resource').map(e => new URL(e.name).pathname)
  const has = part => paths.some(p => p.includes(part))
  const canvas = q('.canvas-wrap canvas')
  const site = key === 'night' ? 'childress' : key
  let ok
  if (['portfolio', 'news', 'stock', 'study'].includes(key)) {
    ok = !!q('.' + key + '-page') && !q('.page-error,.page-loading')
  } else if (key === 'map') {
    ok = !!q('.maplibregl-canvas') && !q('.map-loading,.map-error')
  } else if (key === 'hq') {
    ok = !!canvas && !!q('.view-hq') && has('/hq-city.json')
  } else {
    // Kiowa is undeveloped in this snapshot. SiteView renders Field rather
    // than loading the parking/equipment component on undeveloped land.
    const model = key === 'kiowa' ? '/assets/assets-' : '/CampusProps-'
    ok = !!canvas && q('.campus-head')?.dataset.site === site && has(model)
    if (site === 'childress') ok &&= has('/horizon-hall.glb.gz')
    if (key === 'night') ok &&= location.hash.includes('sky=night') && !!q('.sky-dark')
  }
  return { now: performance.now(), ok: !!ok && has('/infra.json'), visible: !document.hidden,
    fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null,
    size: [innerWidth, innerHeight, devicePixelRatio], touch: matchMedia('(pointer: coarse)').matches,
    resources: paths.length, clock: new Date().toISOString(), hash: location.hash }
}

export async function visit(page, config, key, mode, files, hooks = {}) {
  const { origin } = config
  await page.goto('about:blank')
  await page.cdp('Network.setCacheDisabled', { cacheDisabled: mode === 'cold' })
  await page.events()
  const events = []
  await page.goto(origin + routes[key])
  let ready = null, state, rows
  for (;;) {
    events.push(...await page.events())
    state = await page.evaluate(observe, key)
    if (!state.visible) throw Error('Hidden page')
    if (state.ok && ready == null) ready = state.now
    await hooks.poll?.(page, state)
    if (state.now >= 10_000 || (mode === 'prime' && ready != null)) {
      rows = requests(events, origin, files)
      if (key === 'map') {
        const workers = await page.evaluate(() => performance.getEntriesByType('resource')
          .filter(r => r.name.startsWith(location.origin + '/assets/maplibre-gl-worker-'))
          .map(r => ({ name: r.name, end: r.responseEnd, status: r.responseStatus,
            transfer: r.transferSize, cached: r.deliveryType === 'cache' })))
        completeWorkers(rows, workers)
      }
      const own = rows.filter(r => r.kind === 'own')
      const pending = own.some(r => r.end == null)
      if (!pending && ready != null && state.ok && own.length) {
        ready = Math.max(ready, ...own.map(r => r.end))
        break
      }
      if (state.now >= 30_000) { ready = null; break }
    }
    await pause(ready == null ? 100 : 250)
  }
  return { key, mode, state, ready, ...windows(rows, ready), rows, ...await hooks.result?.(page) }
}

export async function run(task, config) {
  const files = inventory(config.dist)
  const { lanes, keys, runs, revisit, origin, output } = config
  const pages = lanes.map(([label, profile]) => ({ page: task.page(label), profile }))
  const cleanup = []
  try {
    for (const { page, profile } of pages) cleanup.push(await configure(page, profile))
    const modes = [...Array(runs).fill('cold'), ...(revisit ? ['prime', 'revisit'] : [])]
    for (const key of keys) for (const [trial, mode] of modes.entries()) {
      const batch = await Promise.allSettled(pages.map(async ({ page, profile }) => {
        const run = await visit(page, config, key, mode, files)
        if (mode === 'prime') {
          if (run.ready == null) throw Error('Priming failed for ' + key)
          return
        }
        const record = { origin, profile, trial, ...run }
        appendFileSync(output, JSON.stringify(record) + '\n')
        console.log(key, profile, mode, trial, run.ready, run.own?.count, run.ten.gzip, run.state.resources)
      }))
      for (const res of batch) if (res.status === 'rejected') throw res.reason
    }
  } finally {
    await Promise.all(cleanup.map(fn => fn()))
  }
}
