// 상단 바: 제목·기준일 / 뒤로가기 / 하늘(낮·노을·밤·지금) / 공유 / 한영 토글 / ≡ 메뉴(갱신 기록)
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Box, ListOrdered, Share2, Check, Sun, Sunset, Moon, Clock, Map as MapIcon, ChartLine, Newspaper, LayoutDashboard, Menu } from 'lucide-react'
import { localClock } from '../scene/sun.js'
import { AI_LIGHT, MINER_LIGHT } from '../scene/nightColors.js'
import { useAppStore, selectSelectedSite } from '../store/useAppStore.js'
import { useT, pickName } from '../i18n/useT.js'
import { MENU_EVENT } from './menuEvents.js'

// ≡ 메뉴 서랍은 처음 열 때 불러옴 (첫 화면 번들에 넣지 않음 — 첫 화면 용량 한도가 빠듯함)
const AppMenu = lazy(() => import('./AppMenu.jsx'))

function LanguageButton({ mobile = false }) {
  const ko = useAppStore(s => s.lang === 'ko')
  const error = useAppStore(s => s.languageError)
  const busy = useAppStore(s => !!s.pendingLang)
  return <button onClick={() => useAppStore.getState().toggleLang()} aria-busy={busy}
    aria-label={mobile || error ? undefined : 'language'} aria-live="polite">
    {error ? (ko ? '언어 오류 · 재시도' : 'Language error · Retry')
      : mobile ? (ko ? 'English로 변경' : '한국어로 변경') : (ko ? 'EN' : '한국어')}
  </button>
}

export default function TopBar() {
  const t = useT()
  const lang = useAppStore(s=>s.lang), ko=lang==='ko'
  const page = useAppStore(s=>s.page)
  const view = useAppStore(s=>s.view)
  const surface = useAppStore(s=>s.surface)
  const site = useAppStore(selectSelectedSite)
  const hq = useAppStore(s=>s.data?.companies[0]?.hq)
  const active = page || (view==='hq'?'hq':surface)
  const links = [
    ['3d', Box, ko?'캠퍼스':'Campus','3D'], ['map',MapIcon,ko?'지도':'Map'],
    ['portfolio',LayoutDashboard,ko?'사업 현황':'Business',ko?'현황':'Business'],
    ['stock',ChartLine,ko?'주가':'Stock'],['news',Newspaper,ko?'뉴스·공시':'News & filings',ko?'뉴스':'News'],
  ]
  function visit(key){
    const st=useAppStore.getState()
    if(st.tour) st.stopTour()
    if(key==='3d'){
      if(st.surface==='3d' && site) st.setPage(null)
      else st.enterSite3D(site?.id ?? 'childress')
    } else if(key==='map') st.goGlobe()
    else st.setPage(key)
  }
  return <header className="topbar panel">
    <button className="wordmark" onClick={()=>useAppStore.getState().enterSite3D('childress')}>IREN<span>Research</span></button>
    <nav className="sections" aria-label={ko?'주요 화면':'Sections'}>
      {links.map(([key,Icon,label,short])=><button key={key} aria-current={active===key?'page':undefined} onClick={()=>visit(key)}>
        <Icon size={18}/><span>{label}</span><small>{short??label}</small>
      </button>)}
    </nav>
    <button className="study-nav" aria-current={active==='study'?'page':undefined} onClick={()=>visit('study')}>Study</button>
    <div className="tools">
      {active==='hq'&&hq&&<SkyControl t={t} site={hq} hint={false}/>}
      {active==='map'&&<button className="map-list-key" onClick={()=>useAppStore.getState().toggleCampusList()}><ListOrdered size={17}/>{ko?'목록':'List'}</button>}
      <ShareButton lang={lang} title={site?pickName(site,lang):'IREN'}/>
      <LanguageButton />
      <MenuButton t={t} lang={lang} title={site?pickName(site,lang):'IREN'}/>
    </div>
  </header>
}

// ≡ 메뉴 단추: 자주 보지 않는 것(갱신 기록·데이터·출처)을 오른쪽 서랍에 숨겨 둠 — AppMenu.jsx
//   한 번 연 뒤로는 서랍을 붙여 둔 채 열고 닫기만 함 (다시 불러오지 않음)
//   화면 아래 '데이터·출처' 링크는 menuEvents.openMenu('sources') 로 서랍을 열고 그 칸을 펼침
//   lang·title: 휴대폰에서 메뉴 안에 넣는 공유·언어 단추용
function MenuButton({ t, lang, title }) {
  const [open, setOpen] = useState(false)
  const [loaded, setLoaded] = useState(false) // 한 번이라도 열었나 (그 전엔 서랍 코드를 받지 않음)
  const [section, setSection] = useState(null) // 펼쳐 보여 줄 칸 (null = 서랍만)
  useEffect(() => {
    const onOpen = (e) => { setLoaded(true); setSection(e.detail ?? null); setOpen(true) }
    window.addEventListener(MENU_EVENT, onOpen)
    return () => window.removeEventListener(MENU_EVENT, onOpen)
  }, [])
  return (
    <>
      <button className="lang-btn menu-btn" onClick={() => { setLoaded(true); setSection(null); setOpen(true) }}
        aria-label={t.menu.open} title={t.menu.open} aria-haspopup="dialog" aria-expanded={open}>
        <Menu size={15} aria-hidden="true" />
      </button>
      {loaded && <Suspense fallback={null}><AppMenu open={open} section={section} onClose={() => setOpen(false)}><div className="mobile-menu-actions"><ShareButton lang={lang} title={title}/><LanguageButton mobile /></div></AppMenu></Suspense>}
    </>
  )
}

// 하늘 모드 버튼: 낮 / 노을 / 밤 / 지금(그 부지의 현지 시각)
//   밤·노을로 바꾸면 "불 켜진 건물 = 가동 중"이라는 읽는 법을 5초 동안 말풍선으로 알려 줌 (hint=false 면 안 띄움 — 본사 화면)
const SKY_ITEMS = [['day', Sun], ['dusk', Sunset], ['night', Moon], ['live', Clock]]
export function SkyControl({ t, site, hint: withHint = true }) {
  const mode = useAppStore((s) => s.skyMode)
  const setMode = useAppStore((s) => s.setSkyMode)
  const now = useNow(20000) // 현지 시각 표시는 20초마다 갱신
  const clock = localClock(now, { tz: site.tz, lng: site.lng })
  const [hint, setHint] = useState(false)
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])
  const pick = (m) => {
    setMode(m)
    clearTimeout(timer.current)
    setHint(withHint && m !== 'day')
    if (withHint && m !== 'day') timer.current = setTimeout(() => setHint(false), 5000)
  }
  // 좁은 화면용: 버튼 하나를 누를 때마다 낮 → 노을 → 밤 → 지금 순서로 바뀜 (상단 바가 화면 밖으로 넘치지 않게)
  const idx = SKY_ITEMS.findIndex(([m]) => m === mode)
  const [, CurIcon] = SKY_ITEMS[idx] ?? SKY_ITEMS[0]
  const next = SKY_ITEMS[(idx + 1) % SKY_ITEMS.length][0]
  const curText = mode === 'live' ? `${t.sky.live} ${clock}` : t.sky[mode]
  return (
    <div className="sky-control">
      <div className="camera-mode sky-mode" role="group" aria-label={t.sky.label}>
        {SKY_ITEMS.map(([m, Icon]) => {
          const text = m === 'live' ? `${t.sky.live} ${clock}` : t.sky[m]
          return (
            <button key={m} aria-pressed={mode === m} onClick={() => pick(m)} aria-label={text} title={m === 'live' ? `${t.sky.liveTitle} · ${clock}` : text}>
              <Icon size={15} aria-hidden="true" /><span className={m === 'live' ? 'sky-live' : undefined}>{text}</span>
            </button>
          )
        })}
      </div>
      <button className="lang-btn sky-cycle" onClick={() => pick(next)} aria-label={`${t.sky.label}: ${curText} → ${next === 'live' ? t.sky.live : t.sky[next]}`} title={`${t.sky.label}: ${curText}`}>
        <CurIcon size={15} aria-hidden="true" />{mode === 'live' && <span className="sky-live">{clock}</span>}
      </button>
      {hint && (
        <div className="sky-hint" role="status">
          <b>{curText} · {t.sky.hint}</b>
          <span><i style={{ background: AI_LIGHT }} />{t.sky.ai}<i style={{ background: MINER_LIGHT }} />{t.sky.mining}<em>{t.sky.pending}</em></span>
        </div>
      )}
    </div>
  )
}

// ms 마다 현재 시각을 새로 주는 훅 (시계 표시용)
export function useNow(ms) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

// 공유 버튼: 지금 보는 화면(캠퍼스·날짜·탭이 주소에 들어 있음)의 링크를 공유
//   휴대폰처럼 공유 창(navigator.share)이 있으면 그걸 열고, 없으면 링크를 복사한 뒤 "복사됨"을 2초 표시
function ShareButton({ lang, title }) {
  const [copied, setCopied] = useState(false)
  const ko = lang === 'ko'
  const share = async () => {
    const url = window.location.href
    try {
      if (navigator.share && window.matchMedia?.('(pointer: coarse)').matches) {
        await navigator.share({ title: `${title} · IREN 3D`, url })
        return
      }
      if (await copyText(url)) {
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      } else {
        window.prompt(ko ? '이 주소를 복사하세요' : 'Copy this link', url) // 복사가 막힌 환경: 직접 복사하도록 주소를 보여 줌
      }
    } catch {
      // 휴대폰 공유 창을 닫은 경우 — 조용히 무시
    }
  }
  const label = copied ? (ko ? '링크 복사됨' : 'Link copied') : (ko ? '이 화면 공유' : 'Share this view')
  return (
    <button className={`lang-btn share-btn${copied ? ' is-copied' : ''}`} onClick={share} aria-label={label} title={label}>
      {copied ? <Check size={15} aria-hidden="true" /> : <Share2 size={15} aria-hidden="true" />}
      <span>{copied ? (ko ? '복사됨' : 'Copied') : (ko ? '공유' : 'Share')}</span>
    </button>
  )
}

// 링크 복사: 최신 방식(clipboard API) → 막히면 예전 방식(숨긴 입력칸 + copy 명령). 성공하면 true
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const box = document.createElement('textarea')
    box.value = text
    box.setAttribute('readonly', '')
    box.style.cssText = 'position:fixed;top:-1000px;opacity:0'
    document.body.appendChild(box)
    box.select()
    let ok = false
    try { ok = document.execCommand('copy') } catch { ok = false }
    box.remove()
    return ok
  }
}
