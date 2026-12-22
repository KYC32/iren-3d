import { latestReports, money, schedule, sumAnnual, quarterEstimates, quarterOf, quarterLabel } from '../data/revenue.js'
import { useAppStore } from '../store/useAppStore.js'
import { pickName } from '../i18n/useT.js'

export default function CompanyRevenue({data,lang}){
  const ko=lang==='ko'
  const reports=latestReports(data), current=reports[0]
  const units=data.sites.flatMap(site=>schedule(data,site))
  const accepted=units.filter(r=>r.accepted)
  const recognized=sumAnnual(accepted)
  const planned=sumAnnual(units)-recognized
  const scenarios=useAppStore(s=>s.scenarios)
  const q=quarterOf(data.month)
  const dated=units.filter(r=>r.start!=null)
  const changed=dated.some(r=>scenarios[r.key])
  // 표의 네 분기를 한 번에 계산 (행마다 simulate 한 번)
  const shown=[q,q+3,q+6,q+9]
  const base=quarterEstimates(dated,shown), custom=changed?quarterEstimates(dated,shown,scenarios):null
  return <section className="company-revenue">
    <h2>{ko?'IREN 분기 매출':'IREN quarterly revenue'}</h2>
    {current?<><div className="report-line">
      <strong>{money(current.total)}</strong>
      <span>{current.quarter} · {current.end} {ko?'종료':'ended'}<br/>
        AI Cloud {money(current.cloud)}　{ko?'채굴':'Mining'} {money(current.mining)}</span>
    </div>
    <p>{reports.map(r=><a key={r.end} href={r.source} target="_blank" rel="noreferrer">{r.published} · {r.quarter} {money(r.total)} ↗　</a>)}</p>
    {current.operatingArr&&<p>{ko?'회사 발표 연간 반복 매출':'Company ARR'} · {ko?'가동':'Operating'} {money(current.operatingArr)}　{ko?'계약':'Contracted'} &gt;{money(current.contractedFloor)}　{ko?'2027년 1월 목표, 2월까지 지연 가능':'January 2027 target, possibly February'}</p>}
    <p>{ko?'항목별 반올림으로 합계에 차이가 있을 수 있습니다.':'Reported components may differ from totals due to rounding.'}</p></>:<p>{ko?'이 시점에 수록된 분기 실적이 없습니다.':'No results in this dataset for this date.'}</p>}
    {!!units.length&&<>
      <h3>{ko?'건물에 배정된 계약':'Contracts linked to buildings'} · {ko?'연간 추정':'Annual estimate'} {money(sumAnnual(units))}</h3>
      <p>{ko?'계약 총액을 기간과 공개 IT 용량에 따라 나눴습니다. 실적 및 전사 ARR과 합산하지 않습니다.':'Allocated by term and disclosed IT capacity. Keep separate from company ARR and reported revenue.'}</p>
      <div className="annual-allocation">
        <p><span>{ko?'인수·가동 확인분':'Accepted / live'} <b>{money(recognized)}</b></span>
        <span>{ko?'인수 전':'Pending'} <b>{money(planned)}</b></span></p>
        <div aria-hidden="true">{units.map(r=><i key={r.key} data-accepted={r.accepted} style={{flex:r.usdM}}/>)}</div>
      </div>
      <div className="allocation-list">{units.map(r=><button key={r.key} onClick={()=>{
        const st=useAppStore.getState()
        st.enterSite3D(r.siteId)
        st.setMode('revenue')
        st.selectBuilding(r.b.id,true)
      }}><span>{r.contract.customer} · {pickName(r.b,lang)} ↗</span>
        <span>{r.milestone?.from} {r.accepted?(ko?'인수':'Accepted'):r.start==null?(ko?'일정 미확인':'Unconfirmed'):(ko?'목표':'Target')}</span><b>{money(r.usdM)}</b></button>)}</div>
      {!!dated.length&&<><h3>{ko?'인수 일정에 따른 분기 추정':'Quarterly estimates by service date'}</h3>
        <table className="case-table"><thead><tr><th>{ko?'달력 분기':'Calendar'}</th><th>{ko?'기본':'Base'}</th>{changed&&<th>{ko?'내 가정':'Scenario'}</th>}</tr></thead>
        <tbody>{shown.map((m,i)=><tr key={m}><th>{quarterLabel(m)}</th><td>{money(base[i])}</td>{changed&&<td>{money(custom[i])}</td>}</tr>)}</tbody></table>
        <p>{ko?'인수일 또는 목표 기간 마지막 달 첫날부터 일할 계산합니다. 일정 미확인분과 직접 입력한 단가는 제외합니다.':'Prorated from acceptance or the first day of the final target month. Undated units and personal rates excluded.'}</p></>}
    </>}
  </section>
}
