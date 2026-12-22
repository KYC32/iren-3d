import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { schedule } from '../../src/data/revenue.js'
import { viewInfra } from '../../src/data/view.js'
import { makeScenarios, totals, totalsFast } from './bench/scenarios.mjs'

it('one simulate per row gives exactly the quarterEstimate totals', () => {
  const raw = JSON.parse(readFileSync(new URL('../../public/data/infra.json', import.meta.url), 'utf8'))
  const data = viewInfra(raw, 2028 * 12 + 11)
  const rows = data.sites.flatMap(site => schedule(data, site))
  const quarters = Array.from({ length: 20 }, (_, i) => 2025 * 12 + i * 3)
  const scenarios = [{}, ...makeScenarios(rows, 30)]
  const fast = totalsFast(rows, scenarios, quarters), ref = totals(rows, scenarios, quarters)
  expect(fast.flat().some(v => v > 0)).toBe(true)
  expect(fast.flat().every((v, i) => Object.is(v, ref.flat()[i]))).toBe(true)
})
