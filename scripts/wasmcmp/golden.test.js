// PART 12 golden tests: every optimized or relocated path must give exactly the current result.
import { describe, expect, it } from 'vitest'
import { simulate, schedule } from '../../src/data/revenue.js'
import { viewInfra } from '../../src/data/view.js'
import { hqCityLayout } from '../../src/scene/hqCity.js'
import { mergeParts } from '../../src/scene/mergeStatic.js'
import { hallParts, hqFile, readJson } from './inputs.mjs'
import { loadHqFast } from './hqFast.mjs'
import { mergePartsFast, mergeKernel, packGroups } from './mergeFast.mjs'
import { mergeView, revenueInput, same, serializeRevenue } from './golden.mjs'

const raw = readJson('public/data/infra.json')
const months = Array.from({ length: 9 }, (_, i) => 2024 * 12 + i * 6)

describe('R1 revenue', () => {
  const data = viewInfra(raw, months.at(-1))
  const rows = data.sites.flatMap(site => schedule(data, site))
  const options = [{}, { delay: 3 }, { ramp: 6 }, { use: 50 }, { delay: 12, ramp: 12, use: 0 }]
  it('has the five dated contract rows to compare', () => expect(rows.length).toBeGreaterThanOrEqual(5))
  it('gives the same quarters from the picked fields, also after a structured clone', () => {
    for (const row of rows) for (const opt of options) {
      const ref = serializeRevenue(simulate(row, opt))
      expect(same(ref, serializeRevenue(simulate(revenueInput(row), opt)))).toBeNull()
      expect(same(ref, structuredClone(serializeRevenue(simulate(structuredClone(revenueInput(row)), opt))))).toBeNull()
    }
  })
})

describe('R2 date view', () => {
  it('survives a structured clone unchanged for each sampled month', () => {
    for (const m of months) {
      const view = viewInfra(raw, m)
      expect(same(view, structuredClone(view))).toBeNull()
    }
  })
})

describe('R3 HQ layout', () => {
  it('(b) cached centroids and box rejection give the same layout', async () => {
    const { hqCityLayout: fast } = await loadHqFast()
    const ref = hqCityLayout(hqFile())
    expect(same(ref, fast(hqFile()))).toBeNull()
    expect(same(ref, structuredClone(fast(structuredClone(hqFile()))))).toBeNull()
  })
})

describe('R4 Horizon hall merge', () => {
  it('(b) the typed-array kernel gives the same geometry, bit for bit', async () => {
    const halls = await hallParts()
    for (const [name, parts] of Object.entries(halls)) {
      expect(parts.length, name).toBeGreaterThan(0)
      expect(same(mergeView(mergeParts(parts)), mergeView(mergePartsFast(parts)), name)).toBeNull()
    }
  })
  it('the kernel input and output are plain data that survive a structured clone', async () => {
    const { always } = await hallParts()
    for (const g of packGroups(always)) {
      const out = mergeKernel(g.input)
      expect(same(out, mergeKernel(structuredClone(g.input)))).toBeNull()
    }
  })
})
