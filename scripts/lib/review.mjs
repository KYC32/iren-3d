import { toMonth } from '../../src/data/timeline.js'
import { viewInfra } from '../../src/data/view.js'

// Flag elapsed targets only after the final month. An elapsed date never
// creates a phase, acceptance, or a fresh operating estimate.
export function elapsedTargets(infra, today) {
  const view=viewInfra(infra,toMonth(infra.as_of))
  const result=[]
  for (const s of view.sites) for (const b of s.buildings) {
    if (['operating','delivered','retired'].includes(b.status)) continue
    const goal=b.targets?.filter(p=>['operating','delivered'].includes(p.status)).at(-1)
    if(goal && toMonth(goal.from,'end') < toMonth(today))result.push({
      site:s.id,building:b.id,period:goal.from,url:goal.source,
    })
  }
  return result
}
export function review(infra, news, get, today) {
  const sources=[]
  const track=(key,date,limit,ok=true)=>{
    date=date?.slice(0,10)
    const age=(Date.parse(today)-Date.parse(date))/86400000
    sources.push({key,date:date||null,state:!ok||!Number.isFinite(age)?'error':age>limit?'stale':'ok'})
  }
  track('infra',infra.as_of,31)
  track('company',news.company?.fetched_at,4,news.company?.ok)
  track('press',news.press?.fetched_at,4,news.press?.ok)
  track('stock',get('stock')?.last_date,5)
  track('peers',get('peers')?.fetched_at,5)
  track('short',get('short')?.rows?.at(-1)?.date,27)
  const analysts=get('analysts')
  track('ratings',analysts?.checked,31)
  track('consensus',analysts?.consensus?.fetched_at,14)
  track('shares',get('shares')?.checked,95)
  track('statements',get('statements')?.checkedAt,45)
  track('hiring',infra.hiring?.asOf,30)
  track('observations',get('observations')?.checked,30)
  track('restrictions',infra.restrictions?.source.coverage.split(' ~ ').at(-1)+'-01',60)
  const satellite={}
  for(const img of get('satellite')?.images??[]) if(!satellite[img.site]||img.date>satellite[img.site])satellite[img.site]=img.date
  track('satellite',Object.values(satellite).sort().at(-1),42)
  return {sources,satellite,targets:elapsedTargets(infra,today)}
}
