// Monetary values are USD millions. Only published terms enter the base case.
import { toMonth, monthKey } from './timeline.js'
import { contractAllocations } from './hallEstimate.js'

const sec = 'https://www.sec.gov/Archives/edgar/data/1878848/'
export const results = [
  { quarter: 'FY27 Q1', end: '2026-09', published: '2026-11-05', total: 228, cloud: 200, mining: 28,
    operatingArr: 1000, contractedFloor: 4000, source: sec + '000187884826000065/irenreportsq1-fy27result.htm' },
  { quarter: 'FY26 Q4', end: '2026-06', published: '2026-08-27', total: 137, cloud: 71, mining: 67,
    source: sec + '000187884826000051/irenreportsfy26results.htm' },
]

export const steps = [
  ['변전소','Substation'], ['부지·기초','Site & foundations'], ['골조·외장','Structure'],
  ['전기·네트워크','Power & network'], ['냉각','Cooling'], ['GPU 설치','GPU deployment'], ['고객 인수','Acceptance'],
]
export const progressSource = {
  date: '2026-11-05',
  deck: 'https://iren.gcs-web.com/static-files/f80da6ea-9d04-489c-ba7f-52f4b38e6680#page=12',
  transcription: 'https://www.soucebrain.com/',
}
// Atlas transcription of the Q1 deck. Never backfill earlier snapshots or
// extrapolate the seven checkpoints from a general construction status.
const checkpoints = {
  'horizon-1':'2222222', 'horizon-2':'2222110', 'horizon-3':'2222110',
  'horizon-4':'2221100', 'horizon-5':'2110000', 'horizon-6':'2110000',
}
export function stages(site, id, month) {
  return site === 'childress' && month >= toMonth(progressSource.date) ? checkpoints[id] ?? null : null
}
export const knownMonth = data => Math.min(data.month, toMonth(data.as_of))
export const latestReports = data => results.filter(r => toMonth(r.published) <= knownMonth(data))
export function money(m) {
  if (!Number.isFinite(m)) return '—'
  return '$' + Number((m >= 1000 ? m/1000 : m).toFixed(m >= 1000 ? 3 : 2)).toLocaleString('en-US') + (m >= 1000 ? 'B' : 'M')
}

export function schedule(data, site) {
  const cutoff = knownMonth(data)
  const contracts = data.companies.flatMap(c => c.contracts ?? []).filter(c =>
    c.sites?.includes(site.id) && c.signed && toMonth(c.published ?? c.signed) <= cutoff && toMonth(c.signed) <= cutoff)
  const rows = site.buildings.flatMap(b => {
    const accepted = b.phases.find(p => p.basis === 'reported' && ['operating','delivered'].includes(p.status)
      && toMonth(p.from) <= cutoff && toMonth(p.published ?? p.from) <= cutoff)
    const target = b.targets?.find(p => ['operating','delivered'].includes(p.status))
    const start = accepted?.from ?? target?.from
    const month = start ? toMonth(start,'end') : null
    // An elapsed, unconfirmed target does not create an automatic new date.
    return contractAllocations(b, contracts).map(a => ({
      ...a, b, siteId:site.id, accepted:!!accepted, milestone:accepted ?? target,
      minStart:accepted?null:cutoff+1,
      start: accepted || month>cutoff ? month : null,
      key: [site.id,b.id,a.contract.id].join('/'),
    }))
  })
  // A malformed capacity allocation must never inflate a contract total.
  const sums = new Map()
  for (const r of rows) sums.set(r.contract.id,(sums.get(r.contract.id) ?? 0)+r.share)
  return rows.filter(r=>sums.get(r.contract.id)<=1+1e-8)
}

export const sumAnnual = rows => rows.reduce((n,r)=>n+r.usdM,0)
export function quarterEstimate(rows,quarter,scenarios={}) {
  let amount=0, count=0
  for (const row of rows) {
    if(row.start==null) continue
    const run=simulate(row,scenarios[row.key])
    amount+=run.quarters.get(quarter)??0
    count++
  }
  return count ? amount : null
}

export const quarterOf = m => Math.floor(m/3)*3
export const quarterLabel = m => Math.floor(m/12)+' Q'+(Math.floor(m%12/3)+1)
const day = (m,d=1) => Date.UTC(Math.floor(m/12),m%12,d)/86400000
const clamp = (n,min,max) => Math.min(max,Math.max(min,Number(n)||0))

export const assumedKey=(site,b)=>site.id+'/'+b.id+'/assumed'
export function assumedAnnual(site,b,scenarios){
  const opt=scenarios[assumedKey(site,b)]
  if(!opt?.rate)return null
  const entry=assumption(site,b,opt.rate,opt.start??site._month)
  return entry ? entry.usdM*clamp(opt.use??100,0,100)/100 : null
}

export function assumption(site,b,rate,start) {
  if (!(rate>0 && Number.isFinite(rate) && b.it_mw>0 && b.kind?.startsWith('datahall') && Number.isInteger(start))) return null
  return { b, siteId:site.id, usdM:rate*b.it_mw, start, assumed:true, key:assumedKey(site,b) }
}

// Calendar quarters. Each service year earns one annual amount before ramp,
// even across leap years. End date moves with the service commencement date.
export function simulate(row, options={}) {
  const opt = row.accepted ? {} : options
  const start = opt.start ?? row.start
  if (!Number.isInteger(start)) return null
  const first = Math.max(row.minStart??start,start)+Math.round(clamp(opt.delay,0,12))
  const term = row.assumed ? 12 : Math.round(row.contract.term_years*12)
  const ramp = Math.round(clamp(opt.ramp,0,12))
  const usage = row.assumed || row.contract?.pricing === 'usage'
  const annual = row.usdM * (usage ? clamp(opt.use ?? 100,0,100)/100 : 1)
  const exact = row.milestone?.from
  const date = first===row.start && exact?.length===10 ? Number(exact.slice(-2)) : 1
  const boundary = m => Math.min(day(m,date),day(m+1))
  const quarters = new Map()
  let total = 0
  for(let i=0;i<term;i++){
    const m = first+i, year = first+12*Math.floor(i/12)
    const perDay = annual/(boundary(year+12)-boundary(year))
    const fraction = ramp ? Math.min(1,(i+1)/ramp) : 1
    for (let q=quarterOf(m);q<=quarterOf(m+1);q+=3) {
      const days = Math.min(day(q+3),boundary(m+1))-Math.max(day(q),boundary(m))
      if(days<=0) continue
      const amount = perDay*days*fraction
      total += amount
      quarters.set(q,(quarters.get(q)??0)+amount)
    }
  }
  return { first, annual, quarters, total, month:monthKey(first) }
}
