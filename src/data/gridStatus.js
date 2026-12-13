import { toMonth } from './timeline.js'

// Projected milestones must not change the reported connection.
export function gridStatus(site,ko) {
  const cutoff=Math.min(site._month,toMonth(site.as_of))
  const power=site.power.findLast(p=>p.basis==='reported' && toMonth(p.from,'end')<=cutoff)
  const live=power?.energized_mw>0
  const mw=live?power.energized_mw:power?.secured_mw
  const label=live?(ko?'통전':'Energized'):mw?(ko?'확보 · 통전 전':'Secured · pending'):(ko?'계통 미확보':'Grid pending')
  return {live,label,caption:mw?mw.toLocaleString('en-US')+' MW '+label:label}
}
