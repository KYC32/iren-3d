import { describe,it,expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { buildInfra } from '../../scripts/build-data.mjs'
import { viewInfra } from './view.js'
import { toMonth } from './timeline.js'
import { assumedAnnual, quarterEstimate, quarterEstimates, assumption, latestReports, money, schedule, simulate, stages, sumAnnual } from './revenue.js'
import { contractAllocations } from './hallEstimate.js'
const raw=buildInfra()
const at=m=>viewInfra(raw,toMonth(m))
const rowsAt=m=>{
  const data=at(m)
  return schedule(data,data.sites.find(s=>s.id==='childress'))
}

describe('public schedule',()=>{
  it('splits a single agreement once and excludes unallocated deals',()=>{
    const rows=rowsAt('2026-11')
    const ms=rows.filter(r=>r.contract.id==='microsoft-2025')
    expect(ms).toHaveLength(4)
    expect(ms.map(r=>r.usdM)).toEqual([485,485,485,485])
    expect(sumAnnual(ms)).toBe(1940)
    expect(sumAnnual(ms.filter(r=>!r.accepted))).toBe(1455)
    expect(sumAnnual(rows)).toBe(2620)
    expect(money(485/12)).toBe('$40.42M')
    expect(money(485/4)).toBe('$121.25M')
  })
  it('does not turn targets into evidence or leak subsequent announcements',()=>{
    expect(rowsAt('2025-10')).toEqual([])
    expect(rowsAt('2027-04').filter(r=>r.accepted).map(r=>r.b.id)).toEqual(['horizon-1'])
    expect(latestReports(at('2026-07'))).toHaveLength(0)
    expect(latestReports(at('2026-10'))[0].total).toBe(137)
    expect(latestReports(at('2026-11'))[0].total).toBe(228)
    expect(stages('childress','horizon-3',toMonth('2026-10'))).toBeNull()
    expect(stages('childress','horizon-3',toMonth('2026-11'))).toBe('2222110')
    expect(stages('other','horizon-3',toMonth('2027-01'))).toBeNull()
  })
  it('counts separate contracts and only the final version of each id',()=>{
    const contract={id:'a',buildings:['1','2'],term_years:2,value_usd_bn:1,it_mw:50}
    const rows=contractAllocations({id:'1',it_mw:25},[contract,{...contract,value_usd_bn:2},{...contract,id:'b'}])
    expect(sumAnnual(rows)).toBe(750)
    expect(contractAllocations({id:'1',gross_mw:25},[contract])).toEqual([])
    expect(contractAllocations({id:'1',it_mw:60},[contract])).toEqual([])
  })
  it('rejects over-allocation across buildings',()=>{
    const data=at('2026-11')
    const site=data.sites.find(s=>s.id==='childress')
    site.buildings[0].it_mw=55
    expect(schedule(data,site).map(r=>r.contract.id)).toEqual(['nvidia-2026'])
  })
})
describe('service scenarios',()=>{
  const [a,b]=rowsAt('2026-11')
  const q=toMonth('2027-01')
  it('prorates by calendar day and preserves the term through leap years',()=>{
    const baseline=simulate(b), delayed=simulate(b,{delay:1,use:0})
    expect(baseline.quarters.get(q)).toBeCloseTo(485*90/365)
    expect(delayed.quarters.get(q)).toBeCloseTo(485*59/365)
    expect(baseline.total).toBeCloseTo(2425)
    expect(delayed.total).toBeCloseTo(2425)
    expect(simulate(a,{start:q,delay:12,ramp:12})).toEqual(simulate(a))
    expect(simulate(a).total).toBeCloseTo(2425)
    expect(simulate(a).quarters.get(toMonth('2026-07'))).toBeCloseTo(485*49/365)
  })
  it('applies ramp only to the simulated amounts, with a bounded delay',()=>{
    expect(simulate(b,{ramp:6}).total).toBeLessThan(2425)
    expect(simulate(b,{delay:23}).month).toBe('2028-01')
    expect(simulate({...b,start:null})).toBeNull()
    expect(simulate(b,{start:q+2}).first).toBe(q+2)
    expect(b.usdM).toBe(485)
  })
  it('allows assumed IT rates only for known IT MW and respects utilization',()=>{
    const site={id:'s'},hall={id:'b',kind:'datahall_air',gross_mw:50,disclosedMw:50}
    expect(assumption(site,hall,10,q)).toBeNull()
    const model=assumption(site,{...hall,it_mw:50},10,q)
    expect(simulate(model,{use:70}).total).toBeCloseTo(350)
    expect(simulate(model,{use:0}).total).toBe(0)
  })
})

describe('quarterly comparison',()=>{
  it('rolls a single building delay up once, leaving the baseline intact',()=>{
    const rows=rowsAt('2026-11'), q=toMonth('2027-01')
    const base=quarterEstimate(rows,q)
    const scenario=quarterEstimate(rows,q,{[rows[1].key]:{delay:1}})
    expect(base-scenario).toBeCloseTo(485*31/365)
    expect(quarterEstimate(rows,q)).toBe(base)
    expect(quarterEstimate([],q)).toBeNull()
  })
  it('does not book elapsed, unconfirmed targets or fabricate a new target',()=>{
    const data=at('2026-11')
    const site=data.sites.find(s=>s.id==='childress')
    const b=site.buildings.find(b=>b.id==='horizon-3')
    b.targets=[{basis:'target',from:'2026-08',status:'operating'}]
    const row=schedule(data,site).find(r=>r.b===b)
    expect(row.accepted).toBe(false)
    expect(simulate(row)).toBeNull()
    expect(simulate(row,{start:toMonth('2027-03')}).month).toBe('2027-03')
  })
  it('keeps personal estimates separate from scheduled capacity',()=>{
    const site=at('2026-11').sites.find(s=>s.id==='childress')
    const hall=site.buildings.find(b=>b.id==='horizon-5')
    expect(assumedAnnual(site,hall,{})).toBeNull()
    expect(assumedAnnual(site,hall,{'childress/horizon-5/assumed':{rate:10,use:75}})).toBe(375)
    expect(quarterEstimate(rowsAt('2026-11'),toMonth('2026-10'))).toBeCloseTo(485*92/365)
  })
})

// PART 13: several quarters at once must equal one quarterEstimate call per quarter, bit for bit.
describe('quarterEstimates', () => {
  const raw = JSON.parse(readFileSync(new URL('../../public/data/infra.json', import.meta.url), 'utf8'))
  const data = viewInfra(raw, 2028 * 12 + 11)
  const rows = data.sites.flatMap(site => schedule(data, site))
  const quarters = Array.from({ length: 20 }, (_, i) => 2024 * 12 + i * 3)
  it('equals quarterEstimate for each quarter, with and without scenarios', () => {
    const scenarios = [{}, ...rows.map((r, i) => ({ [r.key]: { delay: i % 5, ramp: (i * 3) % 7, use: 40 + i * 7 % 61 } }))]
    for (const s of scenarios) {
      const many = quarterEstimates(rows, quarters, s)
      quarters.forEach((q, i) => expect(Object.is(many[i], quarterEstimate(rows, q, s))).toBe(true))
    }
  })
  it('returns null for every quarter when no row is dated', () => {
    expect(quarterEstimates(rows.map(r => ({ ...r, start: null })), quarters.slice(0, 4))).toEqual([null, null, null, null])
    expect(quarterEstimates([], [2026 * 12])).toEqual([null])
  })
})
