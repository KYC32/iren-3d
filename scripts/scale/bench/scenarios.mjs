// PART 13: deterministic what-if scenarios for the revenue rows, and their quarter totals.
import { quarterEstimate, simulate } from '../../../src/data/revenue.js'

export function makeScenarios(rows, n) {
  let seed = 7
  const next = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  return Array.from({ length: n }, () => Object.fromEntries(rows.map(r => [r.key, { delay: Math.floor(next() * 7), ramp: Math.floor(next() * 7), use: 50 + Math.floor(next() * 51) }])))
}

// Totals only: one number per quarter per scenario.
export const totals = (rows, scenarios, quarters) => scenarios.map(s => quarters.map(q => quarterEstimate(rows, q, s)))

// Same totals with one simulate() per row and scenario instead of one per row, scenario and quarter.
// Rows are added in the same order for every quarter, so the sums are identical to quarterEstimate.
export const totalsFast = (rows, scenarios, quarters) => scenarios.map(s => {
  const amount = new Map(quarters.map(q => [q, 0]))
  let count = 0
  for (const row of rows) {
    if (row.start == null) continue
    const run = simulate(row, s[row.key])
    for (const q of quarters) amount.set(q, amount.get(q) + (run.quarters.get(q) ?? 0))
    count++
  }
  return quarters.map(q => count ? amount.get(q) : null)
})

// Full detail: every row's quarter list per scenario (what a caller would get without reduction).
export const detail = (rows, scenarios) => scenarios.map(s => rows.map(r => {
  const run = r.start == null ? null : simulate(r, s[r.key])
  return run && [...run.quarters]
}))
