import { useState } from 'react'
import { useAppStore } from '../store/useAppStore.js'
import { useT, pickName } from '../i18n/useT.js'
import { gridStatus } from '../data/gridStatus.js'
import { devMilestones } from '../scene/devMilestones.js'
import { fmtWhen } from '../data/events.js'
import { monthKey, toMonth } from '../data/timeline.js'
import { quarterEstimate, assumedKey, knownMonth, schedule, steps, stages, progressAt, sumAnnual, simulate, money, assumption, quarterLabel, quarterOf } from '../data/revenue.js'

function Source({href,children}){
  return href?<a target="_blank" rel="noreferrer" href={href}>{children} ↗</a>:null
}
function ProgressSources({ko,site,units,cutoff}){
  const records=new Set(units.map(b=>progressAt(site.id,b.id,cutoff)))
  return [...records].filter(Boolean).map(record=><p key={record.date}>
    {record.date} · {record.transcription&&<>{ko?'제3자 전사 자료':'Third-party transcription'} <Source href={record.transcription}>IREN Atlas</Source> · </>}
    <Source href={record.deck}>{record.transcription?(ko?'회사 발표 12쪽':'Deck p. 12'):(ko?'회사 발표':'Release')}</Source>
  </p>)
}

function SiteProgress({site,ko,month}) {
  const lang=ko?'ko':'en'
  const grid=gridStatus(site,ko)
  const labels=ko?['부지·전력 확보','통전','착공','첫 인수·가동']:['Land & power secured','Energization','Construction','First acceptance / operation']
  return <section className="milestones">
    <h3>{grid.caption}</h3>
    <ol>{devMilestones(site._raw,month).map((s,i)=><li key={s.key} data-step={s.state==='done'?2:undefined}>
      <span>{labels[i]}</span>
      <b>{s.state==='target'&&(ko?'목표 ':'Target ')}{s.when?fmtWhen(s.when,lang):ko?'미확인':'Unconfirmed'}</b>
    </li>)}</ol>
    <p>{grid.live?(ko?'초록색은 확인된 통전 경로를 보여줍니다. 전력 사용량과 매출은 별도입니다.':'Green traces confirmed energization. Consumption and revenue are separate measures.'):(ko?'미확인 통전 경로는 점선입니다. 계통을 확보하기 전에는 송전망을 표시하지 않습니다.':'Dashed lines indicate pending energization. Grid routes appear once capacity is secured.')}</p>
  </section>
}

function Comparison({site,buildings,cutoff,ko}){
  const st=useAppStore()
  const units=buildings.filter(b=>stages(site.id,b.id,cutoff))
  if(!units.length)return <SiteProgress site={site} ko={ko} month={cutoff}/>
  const names=ko?['예정','진행 중','완료']:['Planned','In progress','Complete']
  return <section className="phase-grid">
    <h3>{ko?'공정별 확인 기록':'Construction record'}</h3>
    <table>
      <thead><tr><th>{ko?'공정':'Stage'}</th>
        {units.map(b=><th key={b.id} scope="col">
          <button aria-label={pickName(b,st.lang)} onClick={()=>st.selectBuilding(b.id,true)}
            onMouseEnter={()=>st.setHover(b.id)} onMouseLeave={()=>st.clearHover(b.id)}>
            {b.id.startsWith('horizon-')?'H'+b.id.split('-').pop():pickName(b,st.lang)}
          </button>
        </th>)}
      </tr></thead>
      <tbody>{steps.map((s,i)=><tr key={s[1]}><th scope="row">{s[ko?0:1]}</th>
        {units.map(b=>{
          const value=stages(site.id,b.id,cutoff)[i]
          if(value==='?')return <td key={b.id} aria-label={ko?'미확인':'Unknown'}>—</td>
          return <td key={b.id} data-step={value} aria-label={names[value]} title={names[value]}>{['○','◐','●'][value]}</td>
        })}
      </tr>)}</tbody>
    </table>
    <p>● {names[2]}　◐ {names[1]}　○ {names[0]}　— {ko?'미확인':'Unknown'}</p>
    <ProgressSources ko={ko} site={site} units={units} cutoff={cutoff}/>
  </section>
}

function Milestones({site,b,cutoff,ko}){
  const codes=stages(site.id,b.id,cutoff)
  const names=ko?['예정','진행 중','완료']:['Planned','In progress','Complete']
  return <section className="milestones">
    <h3>{ko?'공정별 확인 기록':'Construction record'}</h3>
    {codes&&<ol>{steps.map((s,i)=><li key={s[1]} data-step={codes?.[i]}>
      <span>{s[ko?0:1]}</span><b>{names[codes?.[i]]??(ko?'미확인':'Unknown')}</b>
    </li>)}</ol>}
    {codes?<ProgressSources ko={ko} site={site} units={[b]} cutoff={cutoff}/>
      :<p>{ko?'이 시점의 세부 공정 자료가 없습니다.':'No detailed checkpoints available for this date.'}</p>}
  </section>
}

// A reset only clears this building's assumptions. No change to official phases or the URL.
function Simulator({row,ko,site,b,cutoff}){
  const id=row?.key??assumedKey(site,b)
  const opt=useAppStore(s=>s.scenarios[id])??{}
  const edit=useAppStore(s=>s.editScenario)
  const set=patch=>edit(id,patch)
  const target=b.targets?.find(p=>['operating','delivered'].includes(p.status))
  const start=row?row.start:(target?toMonth(target.from,'end'):null)
  const floor=cutoff+1
  const chosen=Math.max(opt.start??start??floor,floor)
  const entry=row??assumption(site,b,opt.rate,chosen)
  const base=row?simulate(row):null
  const model=entry?simulate(entry,{...opt,start:chosen}):null
  const q=quarterOf(Math.min(base?.first??chosen,chosen))
  const [all,expand]=useState(false)
  const end=Math.max(q+9,...(base?.quarters.keys()??[]),...(model?.quarters.keys()??[]))
  const quarters=Array.from({length:(end-q)/3+1},(_,i)=>q+i*3)
  const max=Math.max(1,...(model?.quarters.values()??[]),...(base?.quarters.values()??[]))
  const fields=[['delay',ko?'인수 지연':'Delay',12,0],['ramp',ko?'단계적 가동':'Ramp',12,0]]
  if(!row || row.contract.pricing==='usage') fields.push(['use',ko?'가동률':'Utilization',100,100])
  return <details className="simulator" onToggle={e=>{if(e.currentTarget.open)e.currentTarget.scrollIntoView({block:'start'})}}>
    <summary>{row?(ko?'인수 시점별 매출 비교':'Compare start dates'):(ko?'직접 단가 가정하기':'Model an assumed price')}</summary>
    <p>{ko?'개인 가정 · 현재 세션에만 적용':'Personal scenario · this session only'}</p>
    {!row&&<label>{ko?'연간 단가':'Annual rate'} ($M / IT MW)<input type="number" min="0" step="0.1" placeholder="—" value={opt.rate??''} onChange={e=>set({rate:e.target.value===''?undefined:Math.max(0,+e.target.value)})}/></label>}
    <label>{ko?'인수 가정':'Start month'}<input type="month" min={monthKey(floor)} max={monthKey(floor+120)} value={monthKey(chosen)}
      onChange={e=>{if(e.target.value&&e.target.validity.valid)set({start:toMonth(e.target.value)})}}/></label>
    {fields.map(([key,title,max,value])=><label key={key}>{title}
      <input type="range" min={0} max={max} value={opt[key]??value} onChange={e=>set({[key]:+e.target.value})}/>
      <output>{opt[key]??value}{key==='use'?'%':ko?'개월':'mo'}</output></label>)}
    <button className="reset-case" onClick={()=>set(null)}>{ko?'가정 초기화':'Reset scenario'}</button>
    {model&&<>
      <p>{model.month} {ko?'시작 · 정상 가동 연간':'start · annual at scale'} <b>{money(model.annual)}</b></p>
      <table className="case-table">
        <thead><tr><th>{ko?'달력 분기':'Calendar'}</th><th>{ko?'기본':'Base'}</th><th>{ko?'내 가정':'Scenario'}</th></tr></thead>
        <tbody>{quarters.slice(0,all?undefined:4).map(m=><tr key={m}>
          <th>{quarterLabel(m)}</th>{[base,model].map((v,i)=><td key={i} style={{'--bar':(v?.quarters.get(m)??0)*100/max+'%'}}>{v?money(v.quarters.get(m)??0):'—'}</td>)}
        </tr>)}</tbody>
        <tfoot><tr><th>{row?(ko?'계약 기간':'Term'):(ko?'첫 12개월':'12 months')}</th><td>{money(base?.total)}</td><td>{money(model.total)}</td></tr></tfoot>
      </table>
      {quarters.length>4&&<button onClick={()=>expand(!all)}>{all?(ko?'접기':'Less'):(ko?'전체 분기 보기':'All quarters')}</button>}
    </>}
    <p>{ko?'기본은 목표 기간 마지막 달 1일에 즉시 정상 가동한다고 가정합니다. 분기별 금액은 서비스 연도 기준 일할 계산하며 단계적 가동 시 매월 같은 폭으로 증가합니다.':'Base starts at full service on day one of the last target month. Quarterly estimates use actual days per service year. Ramp increases in equal monthly steps.'}</p>
    <p>{row?(ko?'계약 기간은 인수와 함께 이동합니다. 예약 금액에 가동률을 곱하지 않습니다.':'Term shifts with acceptance. Reserved amounts ignore utilization.'):(ko?'첫 12개월의 가정이며 공개 계약 합계에서 빠집니다.':'First 12 months only. Excluded from linked contracts.')}</p>
  </details>
}

export default function RevenueDetail({site,building,zone}){
  const st=useAppStore(), t=useT(), ko=st.lang==='ko', cutoff=knownMonth(st.data)
  const all=schedule(st.data,site)
  const buildings=zone?.buildings??site.buildings
  const rows=all.filter(r=>building?r.b===building:buildings.includes(r.b))
  const accepted=sumAnnual(rows.filter(r=>r.accepted))
  const amount=sumAnnual(rows)
  const focus=building
  const stage=focus?.phases.filter(p=>p.basis==='reported'&&toMonth(p.from)<=cutoff).at(-1)
  const target=focus?.targets?.find(p=>['delivered','operating'].includes(p.status))
  const title=focus?pickName(focus,st.lang):zone?.name??pickName(site,st.lang)
  const quarter=quarterOf(st.month)
  const modeled=rows.filter(r=>r.start!=null)
  const customized=modeled.some(r=>st.scenarios[r.key]&&!r.accepted)
  const customTotal=quarterEstimate(modeled,quarter,st.scenarios)
  const qTotal=quarterEstimate(modeled,quarter)
  return <div className="revenue-detail">
    <div className="amount-lead">
      <span>{!focus && title+' · '}{ko?'계약 기준 연간 추정':'Annual contract estimate'}</span>
      <strong>{rows.length?money(amount):ko?'산정 보류':'Unpriced'}</strong>
      {rows.length>0&&<p>{ko?'정상 가동 시':'At full service'} · {money(amount/4)} / {ko?'분기':'qtr'}　{money(amount/12)} / {ko?'월':'mo'}</p>}
    </div>
    {!focus&&!buildings.length&&st.mode!=='progress'&&<SiteProgress site={site} ko={ko} month={cutoff}/>}
    {!focus&&st.mode==='progress'&&<Comparison site={site} buildings={buildings} cutoff={cutoff} ko={ko}/>}
    {focus&&<p className="stage-line">
      {stage&&<Source href={stage.source}>{t.status[stage.status]} · {stage.from}</Source>}
      {target&&<> → <Source href={target.source}>{target.from} {ko?'가동 목표':'service target'}</Source></>}
    </p>}
    {focus&&st.mode==='progress'&&<Milestones site={site} b={focus} cutoff={cutoff} ko={ko}/>}
    {rows.length>0?<><p>{ko?'인수·가동 확인분':'Accepted / live'} <b>{money(accepted)}</b>　{ko?'인수 전':'Pending'} <b>{money(amount-accepted)}</b></p>
      {modeled.length>0&&<p>{quarterLabel(quarter)} · {ko?'일할 추정':'Prorated estimate'} <b>{money(qTotal)}</b> {modeled.length<rows.length&&(ko?'일정 미공개 제외':'Dated only')}</p>}
      {customized&&<p>{quarterLabel(quarter)} · {ko?'내 가정':'Scenario'} <b>{money(customTotal)}</b></p>}
      {rows.filter((r,i)=>rows.findIndex(x=>x.contract.id===r.contract.id)===i).map(r=>{
        const c=r.contract
        const portion=rows.filter(x=>x.contract.id===c.id)
        return <p key={c.id}><Source href={c.source}>{c.customer}</Source>　{money(c.value_usd_bn*1000)} ÷ {c.term_years}{ko?'년':'y'}
          {!r.whole&&' × '+portion.reduce((n,x)=>n+x.b.it_mw,0)+'/'+c.it_mw+' MW IT'} = {money(sumAnnual(portion))}</p>
      })}
      <p>{ko?'공개 계약을 기간과 IT 용량에 따라 균등 배분한 추정입니다. 선급금은 한 번만 포함하며 실적은 별도입니다.':'Estimated evenly over the term and IT capacity. Prepayments counted once. Actual revenue is reported separately.'}</p>
      {focus&&rows.map(r=>r.accepted?<p key={r.key}>{ko?'인수 기록은 고정합니다.':'Recorded acceptance is fixed.'}</p>:<Simulator key={r.key} row={r} site={site} b={focus} ko={ko} cutoff={cutoff}/>)}
    </>:<>
      <p>{ko?'이 범위에 배정 가능한 공개 계약 금액과 기간이 없습니다. 추정 합계에서 제외합니다.':'No priced and dated contract can be allocated here. Excluded from totals.'}</p>
      {focus?.it_mw>0&&focus.kind.startsWith('datahall')&&<Simulator key={focus.id} site={site} b={focus} ko={ko} cutoff={cutoff}/>}
    </>}
    {focus&&st.mode!=='progress'&&<Milestones site={site} b={focus} cutoff={cutoff} ko={ko}/>}
    {!focus&&buildings.length>0&&<section className="unit-list">
      <h3>{ko?'건물별 연간 추정':'Annual estimate by building'}</h3>
      {buildings.map(b=>{
        const assigned=all.filter(r=>r.b===b)
        return <button key={b.id} onClick={()=>st.selectBuilding(b.id,true)} onMouseEnter={()=>st.setHover(b.id)} onMouseLeave={()=>st.clearHover(b.id)}>
          <span>{pickName(b,st.lang)}<small>{t.status[b.status]}{site._raw._forecast&&(ko?' · 전망':' · outlook')}{b.it_mw?' · '+b.it_mw+' MW IT':''}</small></span>
          <b>{assigned.length?money(sumAnnual(assigned)):'—'}</b>
        </button>
      })}
    </section>}
    {focus&&<button className="text-link" onClick={()=>st.selectBuilding(null)}>{ko?'건물 목록으로':'Building list'} ↗</button>}
    <p>{ko?'자료 기준일':'Data through'} {st.data.as_of} · {ko?'사업 구성도, 실제 위치와 다름':'Illustrative layout'}</p>
    <button className="text-link" onClick={()=>st.setPage('portfolio')}>{ko?'IREN 분기 실적 보기':'IREN quarterly results'} ↗</button>
  </div>
}
