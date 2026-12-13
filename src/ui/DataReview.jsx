import { useEffect, useState } from 'react'
import './review.css'

const labels={
  infra:['시설·계약 검토','Infrastructure & contracts'], company:['회사·SEC 수집','Company & SEC feed'],
  press:['언론 수집','Media feed'],stock:['종가','Closing price'],peers:['비교 종목','Peers'],
  short:['공매도 잔고','Short interest'],ratings:['증권사 의견 검토','Rating review'],
  consensus:['Nasdaq 전망','Nasdaq estimates'],shares:['주식 공시 검토','Share filing review'],
  statements:['경영진 발언 검토','Management review'],hiring:['공식 채용','Careers'],
  observations:['현장 관찰 검토','Field observations'],restrictions:['미국 규제 자료 종료월','US policy inventory through'],
  satellite:['최신 위성사진','Latest satellite image'],
}
export function useReview(){
  const [report,set]=useState()
  useEffect(()=>{
    const abort=new AbortController()
    fetch('/data/asof-check.json',{cache:'no-cache',signal:abort.signal})
      .then(r=>r.ok?r.json():null).then(set).catch(()=>{if(!abort.signal.aborted)set(null)})
    return ()=>abort.abort()
  },[])
  return report
}

export function DataReview({report,ko,compact=false}){
  if(report===undefined)return null
  if(!report?.sources)return <p className="page-note">{ko?'자료별 확인일을 불러오지 못했습니다.':'Review dates unavailable.'}</p>
  const {sources,targets,satellite,pending}=report
  const old=sources.filter(s=>s.state!=='ok').length
  return <details className="data-review">
    <summary>{ko?'자료별 기준일':'Data coverage'} <span>{ko?'새 공시':'New filings'} {pending.length} · {ko?'재확인 필요':'Review due'} {old+targets.length}</span></summary>
    <dl>{sources.map(({key,date,state})=><div key={key}>
      <dt>{labels[key]?.[ko?0:1]??key}</dt>
      <dd>{state!=='ok'&&<em>{state==='error'?(ko?'수집 오류':'Unavailable'):(ko?'재확인':'Review due')}</em>} {key==='restrictions'?date?.slice(0,7):date??'—'}</dd>
    </div>)}</dl>
    {targets.map(t=><a key={t.site+t.building} href={t.url} target="_blank" rel="noreferrer">{t.site} · {t.building} · {t.period} {ko?'인수 미확인':'Acceptance unconfirmed'} ↗</a>)}
    {!compact&&<details><summary>{ko?'지역별 위성사진 촬영일':'Imagery by site'}</summary>
      <dl>{Object.entries(satellite).map(([site,date])=><div key={site}><dt>{site}</dt><dd>{date}</dd></div>)}</dl>
    </details>}
    <p>{ko?'수집일과 공시 대상 기간은 다를 수 있습니다. 구름으로 가려진 사진은 제외합니다. 채용과 외부 관찰만으로 공정이나 매출을 확정하지 않습니다.':'Feed dates can differ from reporting periods. Cloudy scenes are excluded. Jobs and outside observations alone cannot confirm progress or revenue.'}</p>
  </details>
}
