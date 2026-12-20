// PART 13 scale bench. The page is served with one data/ folder per growth factor.
// No network output; the runner reads window.bench results.
import { quarterEstimate, schedule } from '../../../src/data/revenue.js'
import { viewInfra } from '../../../src/data/view.js'
import { siteFeatures } from '../../../src/map/mapData.js'
import { MONTH_MIN } from './months.mjs'
import { makeScenarios, totals, totalsFast } from './scenarios.mjs'
import { revenueInput } from '../../wasmcmp/golden.mjs'

const now = () => performance.now()
const text = (url) => fetch(url).then(r => r.text())
const timed = (fn) => { const s = now(); const v = fn(); return [now() - s, v] }
// Yield between measurements so the page stays responsive to the runner's polls.
const tick = () => new Promise(r => setTimeout(r, 0))

let worker, seq = 0
const pending = new Map()
const call = (kind, payload) => { const id = ++seq; return new Promise(r => { pending.set(id, r); worker.postMessage({ id, kind, payload }) }) }
const startWorker = () => new Promise(resolve => {
  worker = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data: { id, result } }) => { if (id === 0) resolve(); else { pending.get(id)(result); pending.delete(id) } }
})

window.bench = {
  async run({ rounds = 3, scenarioCounts = [10, 100, 1000], currentLimit = 100, sweeps = [60, 120, 300] } = {}) {
    const files = {}
    for (const f of ['infra-summary', 'infra', 'stock', 'news']) files[f] = await text(`/data/${f}.json`)
    const out = { sizes: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, v.length])), parse: {}, calc: {}, scenarios: {} }
    const raw = JSON.parse(files.infra)
    const last = MONTH_MIN + 59
    const data = viewInfra(raw, last)
    const rows = data.sites.flatMap(site => schedule(data, site))
    const quarters = Array.from({ length: 20 }, (_, i) => 2025 * 12 + i * 3)
    out.counts = { sites: data.sites.length, buildings: data.sites.reduce((n, s) => n + s.buildings.length, 0), rows: rows.length }
    const push = (obj, k, v) => (obj[k] ??= []).push(v)
    for (let r = 0; r < rounds; r++) {
      for (const f of Object.keys(files)) { push(out.parse, f, timed(() => JSON.parse(files[f]))[0]); await tick() }
      push(out.calc, 'monthMove', timed(() => viewInfra(raw, MONTH_MIN + 30))[0]); await tick()
      for (const n of sweeps) { push(out.calc, 'sweep' + n, timed(() => { for (let i = 0; i < n; i++) viewInfra(raw, MONTH_MIN + i) })[0]); await tick() }
      push(out.calc, 'revenue20q', timed(() => quarters.map(q => quarterEstimate(rows, q)))[0]); await tick()
      push(out.calc, 'siteFeatures', timed(() => siteFeatures(data.sites, raw.research))[0]); await tick()
    }
    let t = now(); await startWorker(); out.workerStartMs = now() - t
    const picked = rows.map(r => ({ ...revenueInput(r), key: r.key }))
    t = now(); await call('init', picked); out.workerInitMs = now() - t
    for (const n of scenarioCounts) {
      const scenarios = makeScenarios(rows, n)
      const s = out.scenarios[n] = { main: [], mainFast: [], workerTotals: [], workerDetail: [], detailBytes: null, mismatch: 0 }
      for (let r = 0; r < rounds; r++) {
        // current quarterEstimate per quarter, only up to currentLimit scenarios (it is quarters x slower)
        // one scenario at a time (with a yield between) so no single block runs for seconds; times are summed
        const each = async (fn) => { let ms = 0; const out = []; for (const sc of scenarios) { const [t, v] = timed(() => fn(rows, [sc], quarters)); ms += t; out.push(v[0]); await tick() } return [ms, out] }
        let ref = null
        if (n <= currentLimit) { const [ms, v] = await each(totals); s.main.push(ms); ref = v }
        const [fastMs, fast] = await each(totalsFast)
        s.mainFast.push(fastMs)
        if (ref && JSON.stringify(fast) !== JSON.stringify(ref)) s.mismatch++
        let st = now(); const got = await call('totals', { scenarios, quarters }); s.workerTotals.push(now() - st)
        if (JSON.stringify(got) !== JSON.stringify(fast)) s.mismatch++
        st = now(); const full = await call('detail', { scenarios }); s.workerDetail.push(now() - st)
        s.detailBytes ??= JSON.stringify(full).length
      }
    }
    worker.terminate()
    return out
  },
}
