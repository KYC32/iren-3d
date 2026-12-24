import { lazy, Suspense, useRef, useState, useEffect } from 'react'
import { ChevronDown, ChevronRight, List, Plus, Minus, Scan, Tags, Move, Rotate3D, CalendarDays, X, Play } from 'lucide-react'
import { useAppStore, selectSelectedSite } from '../store/useAppStore.js'
import { useT, pickName } from '../i18n/useT.js'
import { schedule, sumAnnual, money, quarterEstimate, quarterOf, quarterLabel } from '../data/revenue.js'
import { gridStatus } from '../data/gridStatus.js'
import { monthKey } from '../data/timeline.js'
import { localClock } from '../scene/sun.js'
import { SkyControl, useNow } from './TopBar.jsx'
import { campusStatus, powerVersus } from './campusStatus.js'
import { styleOf } from '../data/statusStyle.js'
const TimelineSlider = lazy(()=>import('./TimelineSlider.jsx'))

export function CampusHead(){
  const site=useAppStore(selectSelectedSite)
  const t=useT(), lang=useAppStore(s=>s.lang), ko=lang==='ko'
  const data=useAppStore(s=>s.data)
  const mode=useAppStore(s=>s.mode)
  const scenarios=useAppStore(s=>s.scenarios)
  const [open,setOpen]=useState(false)
  const menu=useRef()
  const now=useNow(20000)
  useEffect(()=>{
    const dismiss=e=>{ if(!menu.current?.contains(e.target)) setOpen(false) }
    const escape=e=>{
      if(e.key!=='Escape'||document.querySelector('dialog[open]'))return
      if(open) setOpen(false)
      else useAppStore.getState().setCampusPanelCollapsed(true)
    }
    document.addEventListener('pointerdown',dismiss)
    document.addEventListener('keydown',escape)
    return ()=>{ document.removeEventListener('pointerdown',dismiss); document.removeEventListener('keydown',escape) }
  },[open])
  if(!site)return null
  const grid=gridStatus(site,ko)
  const rows=schedule(data,site)
  const ms=rows.filter(r=>r.contract.id==='microsoft-2025')
  const headline=ms.length?ms:rows
  const accepted=sumAnnual(headline.filter(r=>r.accepted))
  const changed=headline.some(r=>scenarios[r.key] && !r.accepted)
  const quarter=quarterOf(data.month)
  const total=quarterEstimate(headline,quarter,scenarios)
  const status=mode==='site'&&campusStatus(site,data.month,t.status,ko)
  const versus=powerVersus(site,data.sites,ko)
  const inspect=()=>{
    const st=useAppStore.getState()
    st.setMode(headline.length?'revenue':'progress')
    if(ms.length && st.selectedZoneKey!=='microsoft') st.selectZone('microsoft')
    else {st.selectBuilding(null);st.setCampusPanelCollapsed(false)}
  }
  return <div className="campus-head" data-site={site.id}>
    <div className="campus-picker" ref={menu}>
      <button aria-expanded={open} onClick={()=>setOpen(!open)}><h1>{pickName(site,lang)}</h1><ChevronDown size={20}/></button>
      <p>{site.region} · {site.country}　{localClock(now,site)} {ko?'현지':'local'}</p>
      {open&&<div className="picker-list panel">{data.sites.map(s=>
        <button key={s.id} aria-pressed={s===site} onClick={()=>{setOpen(false);useAppStore.getState().enterSite3D(s.id)}}>
          <span>{pickName(s,lang)}<small>{s.country} · {t.status[s.status]}</small></span>
          {s.grid_mw?s.grid_mw.toLocaleString()+' MW':'—'}
        </button>)}</div>}
    </div>
    <button className="annual-link" onClick={inspect}>
      {headline.length?<><span>{ms.length?'Microsoft · Horizon 1–4':ko?'공개 계약':'Linked contracts'}</span>
      <strong>{money(sumAnnual(headline))}</strong>
      <span>{ko?'연간 환산 추정':'est. / yr'}</span></>:<><strong>{grid.caption}</strong>{versus&&<span>{versus}</span>}<span>{ko?'공정 보기':'Progress'}</span></>}<ChevronRight size={14}/>
    </button>
    {status&&<p className="campus-status">
      {status.groups.map(g=><span key={g.label}>{g.label&&<i>{g.label+' '}</i>}{g.items.map(c=><span key={c.text}><b className="dot" aria-hidden="true" style={{background:styleOf(c.status).color}}/>{c.text+' '}</span>)}</span>)}
      {status.scale&&<span>{status.scale}</span>}
    </p>}
    {mode==='revenue'&&headline.length===0&&<p className="revenue-caption">{ko?'공개 계약 미배정 · 매출 산정 보류':'No allocated contract · estimate unavailable'}</p>}
    {mode==='revenue'&&headline.length>0&&<p className="revenue-caption">
      <span>{ko?'인수 확인':'Accepted'} {money(accepted)}　{ko?'인수 전':'Pending'} {money(sumAnnual(headline)-accepted)}</span>
      {total!=null&&<span>{quarterLabel(quarter)} · {changed?(ko?'내 가정':'Scenario'):(ko?'일할 추정':'Prorated est.')} {money(total)}</span>}
    </p>}
    {mode==='progress'&&<button className="progress-link" onClick={()=>useAppStore.getState().setCampusPanelCollapsed(false)}>
      {ko?'공정 기록과 근거 보기':'Construction records & sources'} <ChevronRight size={14}/>
    </button>}
    <small className="mobile-diagram">{ko?'사업 구성도 · 실제 배치와 다름':'Illustrative layout'}</small>
  </div>
}

export function CampusDock(){
  const site=useAppStore(selectSelectedSite)
  const t=useT(), st=useAppStore(), ko=st.lang==='ko'
  const pan=st.campusDragMode==='pan'
  if(!site)return null
  const actions=[
    [Plus,ko?'확대':'Zoom in',()=>st.zoomBy(1)],
    [Minus,ko?'축소':'Zoom out',()=>st.zoomBy(-1)],
    [pan?Rotate3D:Move,pan?t.campus.rotateLabel:t.campus.panLabel,()=>st.setCampusDragMode(pan?'rotate':'pan'),pan],
    [Tags,ko?'이름표':'Labels',st.toggleLabels,st.mode==='site'?st.showLabels:!st.hideModeLabels],
    [Scan,t.campus.home,st.requestCampusHome],
  ]
  return <>
    <div className="scene-tools">
      <SkyControl t={t} site={site}/>
      {actions.map(([Icon,label,act,pressed])=><button key={label} aria-label={label} title={label} aria-pressed={pressed} onClick={act}><Icon size={17}/></button>)}
    </div>
    {site.id==='childress'&&<button className="film-key" onClick={()=>useAppStore.setState({film:true})}><Play size={14}/>{ko?'지구에서 원자까지':'Earth to atom'}</button>}
    <div className="campus-dock">
      {st.timelineOpen&&<Suspense fallback={null}><TimelineSlider/></Suspense>}
      <div className="dock-line">
        <div className="view-modes">{[['site','현장','Site'],['progress','공정','Progress'],['revenue','매출','Revenue']].map(([key,k,e])=>
          <button key={key} aria-pressed={st.mode===key} onClick={()=>st.setMode(key)}>{ko?k:e}</button>)}</div>
        <span className="diagram-note">{ko?'사업 구성도 · 실제 배치와 다름':'Illustrative layout'}　/　{st.data.as_of} {ko?'자료':'as of'}　/　{site.grid_mw?site.grid_mw.toLocaleString():'—'} MW {ko?'확보':'secured'}</span>
        <button className="date-key" aria-expanded={st.timelineOpen} onClick={st.toggleTimeline}><CalendarDays size={16}/>
          <span>{monthKey(st.month)} <small>{st.month>st.asOfMonth?(ko?'전망':'Target'):(ko?'기록':'Record')}</small></span>
        </button>
        <button className="detail-key" aria-expanded={!st.campusPanelCollapsed} aria-label={ko?'캠퍼스 상세':'Campus details'} onClick={()=>st.setCampusPanelCollapsed(!st.campusPanelCollapsed)}>
          {st.campusPanelCollapsed?<List size={18}/>:<X size={18}/>}<span>{st.mode==='progress'?(ko?'공정표':'Stages'):(ko?'상세':'Details')}</span>
        </button>
      </div>
    </div>
  </>
}
