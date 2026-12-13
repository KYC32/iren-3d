import { z } from 'zod'

const day = z.iso.date(), url = z.url({protocol:/^https$/})
const results = z.object({
  quarter:z.string(), end:z.string().regex(/^\d{4}-(03|06|09|12)$/), published:day,
  total:z.number().nonnegative(), cloud:z.number().nonnegative(), mining:z.number().nonnegative(),
  operatingArr:z.number().positive().optional(), contractedFloor:z.number().positive().optional(), source:url,
}).strict()
const snapshot = z.object({
  site:z.string(), date:day, deck:url, transcription:url.optional(),
  checkpoints:z.record(z.string(),z.string().regex(/^[012?]{7}$/)),
}).strict()

export function checkRevenue(file, company) {
  const parsed=z.object({results:z.array(results).min(1),snapshots:z.array(snapshot)}).strict().safeParse(file)
  if(!parsed.success)return parsed.error.issues.map(x=>x.path.join('.')+' '+x.message)
  const errors=[]
  file.results.forEach((r,i)=>{
    if(r.published.slice(0,7)<r.end || r.published>company.as_of || i && file.results[i-1].end<=r.end) errors.push('분기 실적 기준일 '+r.end)
    // Reported figures are individually rounded to the nearest USD million.
    if(Math.abs(r.total-r.cloud-r.mining)>1) errors.push('분기 매출 합계 '+r.end)
  })
  const seen=new Set()
  file.snapshots.forEach((s,i)=>{
    const site=company.sites.find(x=>x.id===s.site)
    if(!site || s.date>company.as_of || i && file.snapshots[i-1].date>s.date || seen.has(s.site+s.date)) errors.push(s.site+' 공정 기준일 '+s.date)
    seen.add(s.site+s.date)
    for(const id of Object.keys(s.checkpoints))if(!site?.buildings.some(b=>b.id===id))errors.push('공정 건물 ID '+id)
  })
  return errors
}
