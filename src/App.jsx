// =============================================================
// App — 3D 캔버스(뒤) + HTML 오버레이(앞)
// 오버레이 전체는 pointer-events:none 이고 패널만 클릭을 받습니다.
// =============================================================
import { useEffect, Component, lazy, Suspense } from 'react'
import { useAppStore } from './store/useAppStore.js'
import { summaryLoader } from './data/loadSites.js'
import { useT } from './i18n/useT.js'
const loadScene=()=>import('./scene/Scene.jsx')
const Scene = lazy(loadScene)
import TopBar from './ui/TopBar.jsx'
const CampusPanel = lazy(()=>import('./ui/CampusPanel.jsx'))
const MapSidebar = lazy(()=>import('./ui/MapSidebar.jsx'))
const RegionControls = lazy(()=>import('./ui/MapSidebar.jsx').then(m=>({default:m.RegionControls})))
const hud=()=>import('./ui/CampusHud.jsx')
const CampusHead=lazy(()=>hud().then(m=>({default:m.CampusHead})))
const CampusDock=lazy(()=>hud().then(m=>({default:m.CampusDock})))
const loadGeoMap = () => import('./map/GeoMap.jsx')
const GeoMap = lazy(loadGeoMap)
import Footer from './ui/Footer.jsx'
import { RECORD } from './record/recordMode.js'
import { useSkyDark } from './ui/useSkyDark.js'
// 자동 투어는 버튼을 누를 때만 불러옴 (첫 화면 코드 크기를 한도 안에 유지)
const TourPlayer = lazy(() => import('./ui/TourPlayer.jsx'))
// 사업 현황·주가·뉴스 페이지: 상단 네비로 들어갈 때만 불러옴 (첫 화면 번들 밖)
const PortfolioPage = lazy(() => import('./pages/PortfolioPage.jsx'))
const StockPage = lazy(() => import('./pages/StockPage.jsx'))
const StudyPage = lazy(() => import('./pages/StudyPage.jsx'))
const NewsPage = lazy(() => import('./pages/NewsPage.jsx'))
// 날짜 때문에 캠퍼스에서 지도로 나왔을 때만 보이는 안내 → 그때 받음 (첫 화면 용량 절약)
const SiteGoneNotice = lazy(() => import('./ui/SiteGoneNotice.jsx'))
// 경영진 발언 카드 (본사 3D 화면에서 말풍선·CEO 배지·옥상 간판을 누르면 가운데에 열림) — 처음 열 때 불러옴
const StatementsCard = lazy(() => import('./ui/StatementsCard.jsx'))
// 휴대폰 본사 화면: CEO 배지·말풍선을 화면 아래에 (넓은 화면에선 CSS 로 숨김 — 그땐 빌딩 옆 3D 위치에)
const HqDock = lazy(() => import('./ui/HqDock.jsx'))
// "지구에서 원자까지" 영상: 단추를 누를 때만 코드와 영상을 받음
const FilmPlayer = lazy(() => import('./film/FilmPlayer.jsx'))
export const loadSummary = summaryLoader(useAppStore.getState)

class SceneBoundary extends Component {
  state = {failed:false}
  onFailure = () => this.setState({failed:true})
  componentDidMount(){
    window.addEventListener('webglcontextcreationerror',this.onFailure,true)
  }
  componentWillUnmount(){
    window.removeEventListener('webglcontextcreationerror',this.onFailure,true)
  }
  static getDerivedStateFromError(){return {failed:true}}
  render(){
    if(!this.state.failed) return this.props.children
    const ko=this.props.lang==='ko'
    return <div className="render-error">{ko?'3D를 표시할 수 없습니다.':'3D unavailable.'}
      <button onClick={()=>useAppStore.getState().setCampusPanelCollapsed(false)}>{ko?'건물 목록 보기':'Browse buildings'}</button>
      <button onClick={()=>useAppStore.getState().setPage('portfolio')}>{ko?'사업 현황':'Business'}</button></div>
  }
}
export default function App() {
  const t = useT()
  const hqError = useAppStore(s => s.hqError)
  const languageError = useAppStore(s => s.languageError)
  const mode = useAppStore(s=>s.mode)
  const data = useAppStore((s) => s.data)
  const loadError = useAppStore((s) => s.loadError)
  const surface = useAppStore((s) => s.surface)
  const pending = useAppStore((s) => s.pending)
  useEffect(() => {
    if (RECORD || surface !== 'map' || !pending) return
    const st=useAppStore.getState()
    if(pending.type==='site')st.selectSite(pending.id)
    else if(pending.type==='globe')st.goGlobe()
    st.clearPending()
  },[surface,pending])
  const view = useAppStore((s) => s.view)
  const hqCard = useAppStore((s) => s.hqCard) // 본사 화면의 가운데 카드
  const transitioning = useAppStore((s) => s.transitioning)
  const lang = useAppStore((s) => s.lang)
  const dragMode = useAppStore((s) => s.campusDragMode)
  const panelCollapsed = useAppStore((s) => s.campusPanelCollapsed)
  const skyDark = useSkyDark() // 3D 배경이 밤하늘이면 캔버스 위 글자를 밝게 (캠퍼스 제목은 SkyRig 가 넘기는 하늘색을 따름)
  const touring = useAppStore((s) => !!s.tour)
  const siteGone = useAppStore((s) => !!s.siteGoneNotice)
  const page = useAppStore((s) => s.page)
  const film = useAppStore((s) => s.film)
  const campus = !page && data && surface==='3d' && view==='site'

  // 영상을 보다가 뒤로 가기로 캠퍼스를 떠나면, 돌아왔을 때 저절로 다시 틀지 않음
  useEffect(() => { if (film && !campus) useAppStore.setState({ film: false }) }, [film, campus])
  useEffect(() => {
    const initial=useAppStore.getState()
    if (!initial.page && !RECORD && initial.surface === 'map') loadGeoMap()
  }, [])

  // 주소창 해시가 바뀌면(링크 공유·직접 입력) 그 상태로 이동
  useEffect(() => {
    const onHash = () => {
      useAppStore.getState().applyHash(window.location.hash)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // html lang 속성도 언어에 맞춤 (스크린리더용)
  useEffect(() => { document.documentElement.lang = lang }, [lang])

  if (!t) return <div className="center-msg" role={languageError ? 'alert' : 'status'}>
    {languageError
      ? <button onClick={() => useAppStore.getState().loadLanguage()}>{lang === 'ko' ? '언어 불러오기 실패 · 다시 시도' : 'Language unavailable · Retry'}</button>
      : (lang === 'ko' ? '불러오는 중…' : 'Loading…')}
  </div>

  // 녹화 모드: HTML UI 없이 영상 크기(2배)의 캔버스만 렌더링
  if (RECORD) {
    return (
      <div className="app record">
        <div className="canvas-wrap" style={{ width: RECORD.W * RECORD.SS, height: RECORD.H * RECORD.SS }}>
          {data && <Suspense fallback={null}><Scene record /></Suspense>}
        </div>
      </div>
    )
  }

  const loadNotice = <>{loadError}{' '}<button className="lang-btn" onClick={loadSummary}>{lang === 'ko' ? '다시 시도' : 'Retry'}</button></>

  return (
    <div className={`app edition mode-${mode} view-${view} surface-${surface} camera-${dragMode}${panelCollapsed?' detail-collapsed':''}${skyDark?' sky-dark':''}${touring?' touring':''}${page?' has-page':''}`}>
      <div className="canvas-wrap">{!page && data && <Suspense fallback={<div className="scene-loading" role="status">{surface==='map'?(lang==='ko'?'실제 지도 불러오는 중…':'Loading geographic map…'):t.sceneLoading}</div>}>{surface==='map'?<GeoMap/>:<SceneBoundary lang={lang}><Scene /></SceneBoundary>}</Suspense>}</div>

      {/* 뷰 전환 시 덮는 페이드 막 */}
      <div className={`fade${transitioning ? ' on' : ''}`} />

      <div className="overlay">
        <TopBar />

        {page && loadError && <div className="load-error" role="alert">{loadNotice}</div>}
        {page && <Suspense fallback={<div className="page-scroll panel"><div className="page-loading">{t.loading}</div></div>}>{page === 'portfolio' ? <PortfolioPage /> : page === 'stock' ? <StockPage /> : page === 'study' ? <StudyPage /> : <NewsPage />}</Suspense>}
        {campus && <Suspense fallback={null}><CampusHead/></Suspense>}
        {!page && data && surface==='map' && <Suspense fallback={null}><RegionControls/></Suspense>}
        {!page && <div className="middle">
          {data && surface === 'map' && <Suspense fallback={null}><MapSidebar /></Suspense>}
          <div className="spacer" />
          {data && view === 'site' && (!campus || !panelCollapsed) && <Suspense fallback={null}><CampusPanel /></Suspense>}
        </div>}
        {!page && <div className="bottom">
          {campus && <Suspense fallback={null}><CampusDock/></Suspense>}
          {data && view === 'hq' && <Suspense fallback={null}><HqDock /></Suspense>}
          {!campus && (surface==='3d'?<Footer />:<div className="geographic-note">{lang==='ko'?'비공식 리서치 · 현황은 확인 기록, 목표는 전망':'Independent research · Reported status and targets are separate'}</div>)}
        </div>}
      </div>

      {/* 날짜 때문에 캠퍼스에서 지도로 나왔을 때 이유 안내 (지도 화면에서만) */}
      {data && !page && surface === 'map' && siteGone && <Suspense fallback={null}><SiteGoneNotice /></Suspense>}
      {campus && film && <Suspense fallback={null}><FilmPlayer live onClose={() => useAppStore.setState({ film: false })} /></Suspense>}
      {data && touring && <Suspense fallback={null}><TourPlayer /></Suspense>}
      {!page && data && view === 'hq' && hqCard && <Suspense fallback={null}><StatementsCard /></Suspense>}
      {!page && !data && !loadError && <div className="center-msg">{t.loading}</div>}
      {hqError && <div className="dictionary-alert" role="alert">
        <button onClick={() => useAppStore.getState().loadHq()}>{lang === 'ko' ? '본사 문구 오류 · 재시도' : 'HQ text unavailable · Retry'}</button>
      </div>}
      {/* 시설 요약을 받지 못해도 상단 바와 페이지는 그린다(원본과 같음). 주가·뉴스·Study 는 시설 자료 없이 열린다 (PART 14 검수 I3)
          3D·지도 화면은 비어 있으므로 가운데에, 페이지에서는 본문을 덮지 않게 상단 바 아래 한 줄로 (위 overlay 안) */}
      {!page && loadError && <div className="center-msg error" role="alert"><div>{loadNotice}</div></div>}
    </div>
  )
}
