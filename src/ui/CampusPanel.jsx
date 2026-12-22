import RevenueDetail from './RevenueDetail.jsx'
import { useEffect, useState, useRef, useSyncExternalStore, lazy, Suspense } from 'react'
import { ChevronRight, Box, Map as MapIcon, ArrowUpRight, X } from 'lucide-react' // MapIcon: 자바스크립트 기본 Map 과 이름 겹침 방지
import { useAppStore, selectSelectedSite, compactScreen } from '../store/useAppStore.js'
import { pickName, useT } from '../i18n/useT.js'
import { customerZones } from '../data/customerZones.js'
import { signedContractsAt } from '../data/contracts.js' // 그 날짜까지 서명된 계약만 (계약 탭과 같은 기준)
import { claimsAt, locationFor, milestonesAt, EMPTY_RESEARCH } from '../data/research.js'
import { toMonth, monthLabel } from '../data/timeline.js'
import { siteNewsAt } from '../data/siteNews.js' // 보고 있는 달까지의 캠퍼스 소식 (최신 위)
import { styleOf } from '../data/statusStyle.js'
import { knownMonth, schedule } from '../data/revenue.js'
import { buildingPeek } from './buildingPeek.js'
import './campusPeek.css'
import InfraPart from './InfraPart.jsx'
import EvidenceCard from './research/EvidenceCard.jsx'
import PlanHistory from './research/PlanHistory.jsx'
import PhotoGallery from './research/PhotoGallery.jsx'
import { CustomerLogo, logoKeyOf } from './logos/index.jsx'
import HallEstimateCard from './HallEstimateCard.jsx'
// 전력·통신 이중화 · 현장 진척(제3자 관찰) 칸 — 따로 불러와 첫 화면 번들에 안 들어감
const SiteFacts = lazy(() => import('./SiteFacts.jsx'))
const ModelReference = lazy(() => import('./ModelReference.jsx')) // 3D 경관·출처 칸 (큰 경관 표를 첫 화면 번들에서 뺌)
const FigureButton = lazy(() => import('./FigureButton.jsx')) // 고른 건물의 그림(전력 경로·홀 안) 단추
const SiteNews = lazy(() => import('./SiteNews.jsx')) // 캠퍼스 최근 소식 목록 (현황 페이지와 같은 조각)
const SiteRules = lazy(() => import('./SiteRules.jsx')) // 지역 규제 칸 (미국 부지 · 데이터센터 유예·제한, data/restrictions.json)
const SiteSatellite = lazy(() => import('./SiteSatellite.jsx')) // 위성으로 본 변화 (Sentinel-2 월별 사진, public/data/satellite.json)
const SitePromises = lazy(() => import('./SitePromises.jsx')) // 경영진 약속 · 이 캠퍼스 (statements.json 의 promise.site)
const TABS={overview:['현황','Overview'],history:['계획 이력','Plan history'],evidence:['사진·근거','Photos & evidence']}
const onResize=run=>{window.addEventListener('resize',run);return()=>window.removeEventListener('resize',run)}
export default function CampusPanel(){
  const site=useAppStore(selectSelectedSite), st=useAppStore(), t=useT(), panel=useRef(null)
  const {lang,month,detailTab,selectedBuildingId,selectedZoneKey,campusPanelCollapsed:collapsed}=st, ko=lang==='ko'
  const [full, setFull]=useState(false)
  useEffect(()=>setFull(false),[site?.id,collapsed])
  // 휴대폰 3D 에서 건물을 고르면 작은 바(peek)로 먼저 연다 (모양은 campusPeek.css). 넓은 화면에서는 쓰지 않음
  //   opened: 사용자가 펼친 건물. 다른 건물을 고르거나 패널을 닫으면 다시 작은 바부터. 둘러보기는 자막이 패널 카드를 가리켜 늘 펼침
  const phone=useSyncExternalStore(onResize,compactScreen,compactScreen)
  const peekKey=`${site?.id}/${selectedBuildingId}`
  const [opened, setOpened]=useState(null)
  useEffect(()=>setOpened(null),[collapsed,peekKey])
  const canPeek=phone&&st.surface==='3d'&&!st.tour&&!!site?.buildings.some(b=>b.id===selectedBuildingId)
  const peek=canPeek&&!collapsed&&detailTab==='overview'&&opened!==peekKey
  const expand=()=>{setFull(false);setOpened(peekKey)}
  const shrink=()=>{if(detailTab!=='overview')st.setDetailTab('overview');setOpened(null)}
  const gesture=useRef(null), dragged=useRef(false)
  const togglePanel=()=>st.setCampusPanelCollapsed(!collapsed)
  const panelAction=collapsed?(ko?'설명 패널 펼치기':'Expand details'):(ko?'설명 패널 접기':'Collapse details')
  const startDrag=e=>{
    if(e.button!==0)return
    dragged.current=false
    gesture.current={x:e.clientX,y:e.clientY}
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const endDrag=e=>{
    const start=gesture.current
    gesture.current=null
    if(!start)return
    const dy=e.clientY-start.y, dx=e.clientX-start.x
    if(Math.abs(dy)>32&&Math.abs(dy)>Math.abs(dx)){
      dragged.current=true
      if(dy<0&&peek)expand()
      else if(dy<0&&!collapsed)setFull(true)
      else if(dy>0&&full&&!peek)setFull(false)
      else if(dy>0&&canPeek&&!collapsed&&!peek)shrink()
      else st.setCampusPanelCollapsed(dy>0)
    }
  }
  // 끌기 뒤에 따라오는 click 은 무시
  const tap=act=>()=>{if(dragged.current){dragged.current=false;return}act()}
  const drag={onPointerDown:startDrag,onPointerUp:endDrag,onPointerCancel:()=>{gesture.current=null;dragged.current=false}}
  const peekArea=peek?{...drag,onClick:tap(expand)}:{}
  useEffect(()=>{panel.current?.scrollTo({top:0})},[site?.id,detailTab,selectedZoneKey,selectedBuildingId])
  if(!site)return null
  const research=st.data.raw.research??EMPTY_RESEARCH, location=locationFor(site,research)
  const rules=st.data.raw.restrictions?.sites.find(r=>r.site===site.id) // 지역 규제 요약 (미국 부지만 있음)
  const zones=customerZones(site,st.data.companies), zone=zones.find(z=>z.key===selectedZoneKey)
  const building=site.buildings.find(b=>b.id===selectedBuildingId), buildings=zone?.buildings??site.buildings
  const heading=pickName(st.surface==='3d' && building ? building : site,lang)
  const targets=milestonesAt(research,site.id,month,selectedBuildingId).filter(m=>!m.completion&&(!zone||zone.buildings.some(b=>b.id===m.building)))
  const summary=peek&&buildingPeek(building,{rows:schedule(st.data,site).filter(r=>r.b===building),claims:research.claims.filter(c=>c.site===site.id),cutoff:knownMonth(st.data),forecast:site._raw?._forecast,labels:t.status,ko})
  return <aside className={`site-panel panel campus-panel${collapsed?' is-collapsed':''}${peek?' is-peek':full?' is-full':''}`} aria-label={ko?'캠퍼스 상세':'Campus details'}>
    <button className="campus-panel-handle" aria-label={ko?'설명 패널 손잡이':'Details panel handle'} title={ko?'누르거나 위아래로 끌어 펼치기·접기':'Tap or drag up/down to expand or collapse'} aria-expanded={!collapsed&&!peek} aria-controls="campus-panel-content"
      {...drag} onClick={tap(peek?expand:canPeek&&!collapsed?shrink:togglePanel)}><span/></button>
    <div className="campus-heading"><div className="campus-heading-title" {...peekArea}><small>{site.country} / {site.region}</small><h2 title={heading}>{heading}</h2></div>
      <div className="campus-heading-actions">{!collapsed&&<button className="panel-size" aria-expanded={canPeek?!peek:full} aria-controls="campus-panel-content" onClick={peek?expand:()=>setFull(!full)}>{peek?(ko?'자세히':'Details'):full?(ko?"요약":"Summary"):(ko?"크게":"Expand")}</button>}<button className="campus-panel-toggle" onClick={togglePanel} aria-label={panelAction} title={panelAction} aria-expanded={!collapsed} aria-controls="campus-panel-content"><ChevronRight size={15} aria-hidden="true"/><span>{collapsed?(ko?'펼치기':'Expand'):(ko?'접기':'Collapse')}</span></button><button className="close-small" onClick={st.surface==='3d'?togglePanel:st.requestGlobe} aria-label={st.surface==='3d'?panelAction:ko?'캠퍼스 닫기':'Close campus'} title={st.surface==='3d'?panelAction:ko?'캠퍼스 닫기':'Close campus'}><X size={14} aria-hidden="true"/></button></div>
    </div>
    {summary&&<div className="panel-peek" {...peekArea}>
      <p><span className="dot" aria-hidden="true" style={{background:styleOf(summary.stage).color}}/>{summary.status}{summary.next&&` → ${summary.next}`}</p>
      {summary.facts.length>0&&<dl>{summary.facts.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
    </div>}
    <div id="campus-panel-content" className="campus-panel-body" ref={panel} hidden={collapsed}>
    {building?.figure&&<Suspense fallback={<div style={{height:54}}/>}>
      <FigureButton key={building.id} name={building.figure} lang={lang} building={building}/>
    </Suspense>}
    {st.surface==='3d'&&detailTab==='overview'&&<RevenueDetail site={site} building={building} zone={zone}/>}
    {/* 위치·근거 표시. 3D 화면이면 위치 표시 바로 옆에 작은 '지도에서 위치 보기' (같은 캠퍼스를 실제 지도 위에서)
        2026-10-27 사용자 결정: 예전 폭 전체 남색 막대 '실제 지도로'는 뺌 — 뒤로 가기(← · ×)처럼 읽혀 헷갈리고 칸에서 가장 무거웠음 */}
    <div className="research-badges"><span className="research-badge">{location.precise?(ko?'주소 위치 · 경계 미확인':'Address · boundary unverified'):(ko?'지역 위치 · 부지 미확인':'Regional location · parcel unverified')}</span>
      {st.surface==='3d'&&<button type="button" className="map-link" onClick={()=>st.setSurface('map')} title={ko?'이 캠퍼스를 실제 지도 위에서 보기':'See this campus on the geographic map'}><MapIcon size={12} aria-hidden="true"/>{ko?'지도에서 위치 보기':'See on map'}</button>}
      <span className="research-badge">{site.evidenceReview==='partial'?(ko?'건물별 근거 검토':'Building evidence reviewed'):(ko?'근거 이력 미정리':'Evidence history pending')}</span></div>
    {/* 지도 화면에서는 3D 로 들어가는 큰 단추 (여기서 하는 다음 동작이라 그대로) */}
    {st.surface==='map'&&<button className="surface-switch" onClick={()=>st.setSurface('3d')}><Box size={14} aria-hidden="true"/>{ko?'3D 사업 구성도':'3D business diagram'}</button>}
    <div className="zone-switch">{zones.map(z=><button key={z.key} aria-pressed={z.key===selectedZoneKey} onClick={()=>st.selectZone(z.key)}><span className="customer-mark" aria-hidden="true"><CustomerLogo name={logoKeyOf(z.name)} size={16}/></span><span>{z.name}</span></button>)}{(building||zone)&&<button onClick={()=>{st.requestCampusHome();st.syncHash()}}>{ko?'선택 해제':'Clear'}</button>}</div>
    {building&&st.surface==='map'&&<div className="selected-building"><b>{pickName(building,lang)}</b><span>{t.status[building.status]} · {building.lastReported ?? site.as_of}</span></div>}
    {/* 선택한 데이터홀: MW → GPU·랙·계약 기준 연 매출 (추정과 가정을 함께) */}
    {building?.kind.startsWith('datahall')&&detailTab==='overview'&&<details className="hall-summary"><summary>{ko?'GPU와 랙 수 추정':'GPU and rack estimates'}</summary><HallEstimateCard building={building}/></details>}
    {/* 경관·출처 칸: 3D 화면에서만, 따로 불러옴 (ModelReference.jsx) */}
    {st.surface==='3d'&&<Suspense fallback={null}><ModelReference siteId={site.id} ko={ko}/></Suspense>}
    <div className="research-tabs" role="tablist" aria-label={ko?'상세 정보':'Detail tabs'}>{Object.entries(TABS).map(([key,names])=><button role="tab" key={key} id={`tab-${key}`} aria-controls="campus-tabpanel"  aria-selected={detailTab===key} onClick={()=>{setOpened(peekKey);st.setDetailTab(key)}}>{names[ko?0:1]}</button>)}</div>
    <div role="tabpanel" id="campus-tabpanel" aria-labelledby={`tab-${detailTab}`}>
    {detailTab==='overview'&&<>
      <dl className="sp-specs"><div><dt>{zone?(ko?'공개 IT 용량 합계':'Disclosed IT capacity'):(ko?'확보 전력':'Secured power')}</dt><dd>{zone?`${zone.itMw || '—'} MW`:!site.grid_mw&&site.planned?(ko?`— (계획 ${site.planned.mw} MW · 계통 미확보)`:`— (${site.planned.mw} MW planned · grid not secured)`):`${site.grid_mw || '—'} MW`}</dd></div><div><dt>{ko?'정보 기준일':'Data as of'}</dt><dd>{site.as_of}</dd></div></dl>
      {zone&&<ul className="zone-statuses">{zone.statuses.map(s=><li key={s.status}><span className="dot" style={{background:styleOf(s.status).color}}/>{t.status[s.status]}<b>{s.count}{ko?'동':' bldgs'}{s.itMw?` · ${s.itMw} MW IT`: ''}</b></li>)}</ul>}
      {/* 기준일 이후(미래)는 회사 목표 기준 전망, 기준일까지는 확인 기록 — 어느 쪽인지 안내 */}
      <p className={`research-note${site._raw?._forecast?' is-forecast':''}`}>{site._raw?._forecast
        ?(ko?'기준일 이후는 회사가 발표한 목표 일정대로 진행한 전망입니다. 실제 진행과 다를 수 있습니다.':'After the as-of date, this is an outlook that follows company-announced targets. Actual progress may differ.')
        :(ko?'기준일까지의 상태는 마지막 확인 기록입니다. 목표일 경과만으로 가동으로 전환하지 않습니다. 일부 기존 수치는 원문 재검토가 필요합니다.':'Up to the as-of date, statuses follow reported records, not elapsed target dates. Some legacy figures still need source review.')}</p>
      {month<toMonth(site.as_of)&&<p className="research-note attention">{ko?'과거 공개일이 확인되지 않은 항목은 제외했습니다. 과거 기록이 불완전할 수 있습니다.':'Items without historical publication dates are excluded; historical coverage may be incomplete.'}</p>}
      {targets.length>0&&<button className="next-target" onClick={()=>st.setDetailTab('history')}><small>{ko?'다음 확인 목표':'Target to monitor'}</small><b>{targets[0].latest?.target} · {ko?targets[0].title_ko:targets[0].title_en}</b><span>{ko?'계획 이력 확인 →':'View plan history →'}</span></button>}
      {st.surface==='map'&&<><h3>{zone?`${zone.name} · `:''}{ko?'건물·단계':'Buildings & phases'}</h3><div className="research-buildings">{buildings.map(b=><button key={b.id} className={b.id===selectedBuildingId?'selected':''} onClick={()=>st.selectBuilding(b.id,true)}><span className="dot" style={{background:styleOf(b.status).color}}/><span><b>{pickName(b,lang)}</b><small>{t.status[b.status]} · {b.evidenceReview==='verified'?(ko?'원문 확인':'Source reviewed'):(ko?'재검토 필요':'Needs review')}</small></span><strong>{b.it_mw?`${b.it_mw} IT`:b.disclosedMw?`~${b.disclosedMw} MW*`:b.gross_mw?`${b.gross_mw} MW`:'—'}</strong></button>)}</div>
      </>}
      {buildings.some(b=>b.disclosedMw)&&<p className="research-note">{ko?'* IT·총전력 기준 미명시. 용량 합계와 분리합니다.':'* IT/gross basis unspecified; excluded from typed capacity totals.'}</p>}
      {!buildings.length&&<p className="research-empty">{ko?'이 시점에 확인 가능한 건물 기록 없음':'No building records available at this date'}</p>}
      {/* 최근 소식: 보고 있는 달까지의 캠퍼스 소식 (지난 날짜를 보면 제목에 'O년 O월까지') · 캠퍼스 전체 소식이라 고객 구역을 고르면 숨김 */}
      {!zone&&<Suspense fallback={null}><SiteNews key={site.id} items={siteNewsAt(site,month)} lang={lang}
        title={<h3>{ko?'최근 소식':'Recent news'}{month<toMonth(site.as_of)&&(ko?` · ${monthLabel(month,lang)}까지`:` · through ${monthLabel(month,lang)}`)}</h3>}
        empty={ko?'이 시점까지 공개된 소식이 없습니다.':'No news published by this date.'}/></Suspense>}
      {/* 경영진 약속: 이 캠퍼스에 걸린 약속이 있을 때만 · 누르면 본사 화면 약속 타임라인 */}
      {!zone&&<Suspense fallback={null}><SitePromises siteId={site.id} lang={lang}/></Suspense>}
      {!zone&&<Suspense fallback={null}><SiteFacts site={site} month={month} lang={lang}/></Suspense>}
      {/* 위성 사진: 목록에 그 부지 사진이 있을 때만 (지금은 미국 부지 4곳) · 보고 있는 달까지 찍힌 것만 */}
      {!zone&&<Suspense fallback={null}><SiteSatellite site={site} month={month} lang={lang}/></Suspense>}
      {/* 지역 규제: 자료가 있는 미국 부지만 (자료 기간이 2026-10 까지라 지난 날짜를 봐도 같은 요약) */}
      {!zone&&rules&&<Suspense fallback={null}><SiteRules rules={rules} source={st.data.raw.restrictions.source} actions={st.data.raw.restrictions.stateActions} lang={lang}/></Suspense>}
      {!collapsed && <PanelEvidence research={research}>{fullResearch => {
        const info = locationFor(site, fullResearch)
        return <>
          <h3>{ko?'현장 자료':'Site imagery'}</h3>
          <PhotoGallery site={site} buildingId={selectedBuildingId} buildingIds={zone?.buildings.map(b=>b.id)} research={fullResearch} month={month} lang={lang} compact/>
          <h3>{ko?'위치 근거':'Location evidence'}</h3>
          <p className="research-note">{ko?info.note_ko:info.note_en}</p>
          <a href={info.source??site.sources[0]} target="_blank" rel="noreferrer">{ko?'위치 관련 원문':'Location source'}<ArrowUpRight size={12} aria-hidden="true"/></a>
        </>
      }}</PanelEvidence>}
    </>}
    {detailTab==='history'&&<PlanHistory site={site} buildingId={selectedBuildingId} buildingIds={zone?.buildings.map(b=>b.id)} research={research} month={month} lang={lang}/>}
    {detailTab==='evidence'&&<>
      {!collapsed && <PanelEvidence research={research}>{fullResearch => {
        const claims = claimsAt(fullResearch, site.id, month, selectedBuildingId)
          .filter(c => !zone || zone.buildings.some(b => b.id === c.building))
        return <>
          <PhotoGallery site={site} buildingId={selectedBuildingId} buildingIds={zone?.buildings.map(b=>b.id)} research={fullResearch} month={month} lang={lang}/>
          <h3>{ko?'검토된 근거':'Reviewed evidence'}</h3>
          {claims.map(c => <div key={c.id}>
            <span className="research-badge">{c.basis==='target'?(ko?'회사 목표':'Company target'):(ko?'회사 발표':'Company reported')}</span>
            <EvidenceCard sourceId={c.sourceId} research={fullResearch} locator={c.locator} summary={`${c.building??''} · ${ko?c.summary_ko:c.summary_en}`} lang={lang}/>
          </div>)}
          {!claims.length && <p className="research-empty">{ko?'이 범위의 원문 검토 기록이 없습니다.':'No reviewed claims for this selection.'}</p>}
        </>
      }}</PanelEvidence>}
      <h3>{ko?'연결된 고객 계약':'Linked customer contracts'}</h3>{signedContractsAt(st.data.companies.flatMap(c=>c.contracts??[]),month).filter(c=>c.sites.includes(site.id)&&(!zone||zone.contracts.includes(c))&&(!building||c.buildings?.includes(building.id))).map(c=><article className="contract-research" key={c.id}><b>{c.customer}</b><span>{c.value_usd_bn!=null?`$${c.value_usd_bn}bn`: '—'} · {c.term_years} {ko?'년':'years'}</span><p>{ko?c.note_ko:c.note_en}</p><a href={c.source} target="_blank" rel="noreferrer">{ko?'계약 원문':'Contract source'}<ArrowUpRight size={12} aria-hidden="true"/></a></article>)}<p className="research-note">{ko?'계약금액·고객 인수는 실제 매출과 구분합니다.':'Contract value and customer acceptance are distinct from recognized revenue.'}</p></>}
    </div>
    </div>
  </aside>
}

// 연구 자료가 없는 데이터셋에는 원래의 빈 표시를 유지한다.
function PanelEvidence({ research, children }) {
  if (research === EMPTY_RESEARCH) return children(research)
  return <InfraPart part="evidence">{children}</InfraPart>
}
