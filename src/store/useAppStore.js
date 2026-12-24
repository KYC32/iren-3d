// 앱 전역 상태 (zustand)
// "스토어가 진실의 원천, 3D 씬과 HTML UI 는 그 투영" 구조입니다.
import { create } from 'zustand'
import { languageState } from '../i18n/language.js'
import { RECORD } from '../record/recordMode.js'
import { customerKey, customerZones } from '../data/customerZones.js'
import { STATUS } from '../data/status.js'
import { parseHash, buildHash, lessons } from './hashState.js'
import { viewInfra, asOfMonth } from '../data/view.js'
import { toMonth, monthKey } from '../data/timeline.js'
import { buildEvents } from '../data/events.js'
import { SINGLE_COMPANY } from '../config.js'

// 처음 열 때 URL 해시(#date=…&site=…&c=…&color=…)를 읽어 그 상태로 시작합니다.
function route(hash) {
  if (!hash && !new URLSearchParams(window.location.search).has('record')) return {site:'childress',surface:'3d'}
  return parseHash(hash)
}
const initial = route(window.location.hash)
const collapsedFor = h => h.surface === '3d' ? !(h.building || h.zone || h.tab) : compactScreen()
// 영상(record=x·shorts)만 회사 목표가 이뤄진 상태로 그림. 공유 그림(record=og)은 사이트 첫 화면과 같은 확인 기록 상태
const planned = new URLSearchParams(window.location.search).has('record') && RECORD?.format !== 'og'
const snapshot = (raw, month) => viewInfra(raw, month, { observed: !planned })

// 타임라인 슬라이더 범위
export const MONTH_MIN = toMonth('2024-01')
export const MONTH_MAX = toMonth('2028-12')

// 휴대폰 화면인지 — CSS 의 휴대폰 조건(max-width:767px, 또는 1100px 이하 터치)과 같음
export const compactScreen = () => window.innerWidth < 768 || !!window.matchMedia?.("(max-width: 1100px) and (pointer: coarse)").matches
// 호버 해제 지연 (ms) — clearHover 참고
const HOVER_CLEAR_MS = 80
// 지금 호버를 "누가" 걸었는지('3d' = 캔버스 속 물체, 'dom' = 라벨·목록 같은 HTML)와 몇 번째 호버인지.
// 라벨(HTML)이 R3F 이벤트 영역 안에 붙어 있어서, 라벨 위에서 움직이면 R3F 가 라벨 뒤를 다시 검사해
// "건물에서 나감"을 보냄 → 출처가 다르면 그 해제는 무시해야 라벨 호버가 지워지지 않음
let hoverSrc = null
let hoverSeq = 0

export const useAppStore = create((set, get) => ({
  // ----- 데이터 -----
  mode: initial.mode ?? 'site',
  showLabels: false,
  hideModeLabels:false,
  timelineOpen: false,
  scenarios: {},
  editScenario: (key, edit) => set(st => ({ scenarios:{ ...st.scenarios, [key]:edit ? {...st.scenarios[key],...edit} : undefined } })),
  setMode: mode => {
    set({ mode, hideModeLabels:false, detailTab:'overview', timelineOpen:false, playing:false })
    get().syncHash()
  },
  toggleTimeline: () => {
    set(st => ({timelineOpen:!st.timelineOpen, playing:false, ...(compactScreen()?{campusPanelCollapsed:true}:{})}))
    get().syncHash()
  },
  toggleLabels: () => set(st=>st.mode==='site'?{showLabels:!st.showLabels}:{hideModeLabels:!st.hideModeLabels}),
  zoom: null,
  zoomBy: direction => set({zoom:{direction}}),
  data: null,            // 화면용 데이터 = viewInfra(원본, 지금 날짜)
  loadError: null,
  // ----- 타임라인 -----
  month: null,           // 지금 보고 있는 날짜 (월 번호). 원본을 받으면 기준일 또는 해시의 date 로 설정
  asOfMonth: null,       // 데이터 기준일 (이 이후는 "회사 발표 목표")
  playing: false,        // 재생 중인지

  // ----- 화면 상태 -----
  view: initial.site ? 'site' : initial.hq ? 'hq' : 'globe',   // 'globe' | 'site' | 'hq'(시드니 본사 3D 건물 + 경영진 발언, 주소 #hq=1)
  selectedSiteId: initial.site ?? null,    // 선택된 사이트 id
  hoverId: null,                           // 마우스 올린 사이트/건물 id
  selectedBuildingId: null,                // 캠퍼스에서 클릭해 고른 건물 id (패널 항목과 연동)
  selectedZoneKey: null,
  surface: initial.surface ?? (initial.hq && !initial.site ? '3d' : 'map'), // 본사 화면은 늘 3D
  detailTab: initial.tab ?? 'overview',
  campusPanelCollapsed: compactScreen(),
  // 날짜를 옮겨 보던 캠퍼스가 사라져 지도로 나왔을 때의 안내 { siteId, month } (SiteGoneNotice.jsx 가 표시)
  siteGoneNotice: null,
  mapCamera: null,
  mapRegion: { country: 'NA', seq: 0 },
  cameraHomeSeq: 0,
  campusDragMode: 'rotate',
  skyMode: initial.sky ?? 'live',
  film: false,                             // "지구에서 원자까지" 영상을 보는 중인지
  lesson: initial.lesson ?? null,
  page: initial.page ?? null,              // 지도 대신 보여 줄 페이지: null(지도) | 'stock'(주가) | 'news'(뉴스)
  stockAt: initial.at ?? null,             // 주가 차트에서 강조할 날짜 (뉴스에서 "차트에서 보기")
  tour: null,                              // 자동 투어 진행 상태: null | { step: 몇 번째 단계(0부터), seq } (TourPlayer 가 읽음)           // 3D 캠퍼스 하늘: 'day' 낮 | 'dusk' 노을 | 'night' 밤 | 'live' 지금(현지 시각)
  buildingFly: null,                       // { id, seq } 패널에서 건물을 고르면 카메라가 그 건물로 (seq 로 같은 건물 재요청도 구분)
  transitioning: false,                    // 카메라 전환(페이드) 중인지
  // 카메라 전환 요청: UI/핀이 요청하면 CameraRig 가 애니메이션 후 실제로 view 를 바꿉니다
  pending: null,                           // null | { type: 'site', id } | { type: 'globe' }
  ...languageState(set, get, RECORD?.lang ?? ((navigator.language || 'ko').startsWith('ko') ? 'ko' : 'en')),
  // 상태 필터: 비어 있으면 전체 표시, 값이 있으면 그 상태만 강조
  activeStatuses: new Set(),
  // 회사·그룹 필터 (비어 있으면 전체)
  activeCompanies: new Set(initial.companies ?? []),
  activeGroups: new Set(),
  // 핀 색 기준: 'status'(가동·건설·계획 상태색) | 'company'(회사색)
  colorMode: initial.color ?? 'status',
  // 순위표 기준 지표: secured(확보) | ai(AI 가동) | building(건설·시운전)
  rankMetric: 'secured',
  // 왼쪽 패널 탭: 'rank'(회사 순위) | 'sites'(사이트 목록)
  leftTab: SINGLE_COMPANY ? 'sites' : 'rank',
  // 사건 목록 (원본에서 한 번 계산): 타임라인 눈금·다가오는 일정·계약
  events: [],
  // 지도에 고객 계약 연결선 표시
  showContracts: true,
  // 마우스를 올린 계약 id (그 계약선만 강조)
  hoverContract: null,
  // 모바일: 순위·사이트 패널을 바텀시트로 열었는지
  sheetOpen: false,
  mapListCollapsed: false,
  // 본사 3D 화면의 가운데 카드: null | { tab: 'promises' 약속 타임라인 | 'statements' 발언, person?: 사람 id, open?: 펼친 약속 id }
  //   (CEO 성적표 → 약속 탭, CEO 사진 → 그 사람 발언, 말풍선 → 발언 탭) — 열려 있으면 주소에 card=탭
  hqCard: null,

  // ----- 액션 -----
  // 첫 화면 자료를 받으면 시작 날짜를 정하고 화면용 데이터를 만듦
  setRaw: (raw) => {
    const asOf = asOfMonth(raw.as_of)
    const h = route(window.location.hash)
    const m = Math.min(MONTH_MAX, Math.max(MONTH_MIN, h.date ? toMonth(h.date) : asOf))
    const data = snapshot(raw, m)
    const id = data.sites.some((s) => s.id === h.site) ? h.site : null
    set({ asOfMonth: asOf, month: m, data, events: buildEvents(raw),
      selectedSiteId: id, view: id ? 'site' : h.hq ? 'hq' : 'globe', loadError: null, campusPanelCollapsed: collapsedFor(h), mode:h.mode ?? "site",
      surface: id ? h.surface ?? 'map' : h.hq ? '3d' : 'map', detailTab: h.tab ?? 'overview', // #hq=1 = 본사 3D 화면
      selectedBuildingId: data.sites.find((s)=>s.id===id)?.buildings.some((b)=>b.id===h.building) ? h.building : null,
      // 공유 링크(#building=)로 열면 카메라도 그 건물로 (전엔 선택만 되고 캠퍼스 전체 시점에 남았음)
      buildingFly: data.sites.find((s)=>s.id===id)?.buildings.some((b)=>b.id===h.building) ? { id: h.building, seq: 1 } : null,
      selectedZoneKey: customerZones(data.sites.find((s)=>s.id===id) ?? {buildings:[]},data.companies).some((z)=>z.key===h.zone) ? h.zone : null,
      activeCompanies: new Set((h.companies ?? []).filter((id) => raw.companies.some((c) => c.id === id))),
      colorMode: h.color ?? 'status', skyMode: h.sky ?? 'live', page: h.page ?? null, lesson: h.lesson ?? null, stockAt: h.at ?? null,
      hqCard: !id && h.hq && h.card ? { tab: h.card } : null, // #hq=1&card=promises → 약속 탭 카드가 열린 채
      // #hq=1 로 들어오면 지역 단추도 '본사'로 — 본사 화면에서 지도로 돌아가면 시드니가 보이게 (GeoMap 이 첫 지역으로 본사 처리)
      ...(!id && h.hq ? { mapRegion: { country: 'HQ', seq: get().mapRegion.seq } } : {}),
    })
    get().syncHash()
  },
  // 날짜 바꾸기 → 그 날짜의 상태로 화면용 데이터 다시 계산
  setMonth: (m, sync=true) => {
    if (!Number.isFinite(m)) return
    const mm = Math.min(MONTH_MAX, Math.max(MONTH_MIN, Math.round(m)))
    const { data, month } = get()
    if (!data || mm === month) return
    const nextData = snapshot(data.raw, mm)
    const st = get()
    const missing = (id) => id && !nextData.sites.some((s) => s.id === id)
    const leaveSite = (st.view === 'site' && missing(st.selectedSiteId)) ||
      (st.pending?.type === 'site' && missing(st.pending.id))
    const site = nextData.sites.find((s) => s.id === st.selectedSiteId)
    set({ month: mm, data: nextData,
      ...(!site || !customerZones(site, nextData.companies).some((z) => z.key === st.selectedZoneKey) ? { selectedZoneKey: null } : {}),
      ...(leaveSite && st.pending?.type !== 'globe' ? { pending: { type: 'globe' } } : {}),
      // 보던 캠퍼스가 고른 날짜엔 아직 없어 지도로 나가게 될 때: 왜 나갔는지 안내 (투어 중엔 대본이 화면을 옮기므로 생략)
      ...(leaveSite && !st.tour && st.view === 'site' && st.selectedSiteId
        ? { siteGoneNotice: { siteId: st.selectedSiteId, month: mm } } : {}),
      ...(!site?.buildings.some((b) => b.id === st.selectedBuildingId)
        ? { selectedBuildingId: null, buildingFly: null } : {}),
    })
    if (sync && !get().playing) get().syncHash()
  },
  clearSiteGoneNotice: () => set({ siteGoneNotice: null }),
  setPlaying: (v) => {
    set({ playing: v })
    if (!v) get().syncHash()
  },
  // 지금 상태를 주소창 해시에 반영 (공유 링크용). 기준일이면 date 생략
  syncHash: (push=false) => {
    const st = get()
    const hash = buildHash({
      site: st.view === 'site' ? st.selectedSiteId : null,
      date: st.month != null && st.month !== st.asOfMonth ? monthKey(st.month) : null,
      companies: [...st.activeCompanies],
      color: st.colorMode, surface: st.surface, mode: st.mode, tab: st.detailTab, building: st.selectedBuildingId, zone: st.selectedZoneKey,
      sky: st.skyMode, page: st.page, lesson: st.lesson, at: st.stockAt, hq: st.view === 'hq',
      card: st.view === 'hq' && st.hqCard ? st.hqCard.tab : null,
    })
    const method = push && window.history.pushState && hash !== window.location.hash && !st.tour ? 'pushState' : 'replaceState'
    // Direct lesson links have no list behind them. Keep this flag across in-place lesson changes.
    const fromStudy = st.lesson && (method === 'pushState' || window.history.state?.fromStudy)
    window.history[method](fromStudy ? { fromStudy: true } : null, '', hash || window.location.pathname + window.location.search)
  },
  // 해시에서 생략된 값도 기본값으로 복원합니다. 데이터 로딩 전에는 setRaw가 처리합니다.
  applyHash: (hash) => {
    const st = get()
    const h = route(hash)
    set({ page: h.page ?? null, lesson: h.lesson ?? null, stockAt: h.at ?? null }) // 페이지(주가·뉴스)는 시설 데이터 없이도 열림 → 먼저 반영
    if (!st.data) return
    set({ playing: false })
    st.setMonth(h.date ? toMonth(h.date) : st.asOfMonth, false)
    const next = get()
    const id = next.data.sites.some((s) => s.id === h.site) ? h.site : null
    set({
      activeCompanies: new Set((h.companies ?? []).filter((id) => next.data.companies.some((c) => c.id === id))),
      colorMode: h.color ?? 'status', skyMode: h.sky ?? 'live',
    })
    // 주소(해시)로 이동할 땐 카메라 전환 애니메이션 없이 바로 그 화면으로 (pending: null)
    set({ transitioning: false, surface: id ? h.surface ?? 'map' : h.hq ? '3d' : 'map', detailTab: h.tab ?? 'overview', selectedSiteId: id, view: id ? 'site' : h.hq ? 'hq' : 'globe', pending: null,
      campusPanelCollapsed: collapsedFor(h), mode:h.mode ?? "site", playing:false, timelineOpen:false, hqCard: !id && h.hq && h.card ? { tab: h.card } : null,
      // 본사 주소로 바뀌면 지역도 '본사'로 (본사 화면에서 지도로 돌아가면 시드니)
      ...(!id && h.hq && get().mapRegion.country !== 'HQ' ? { mapRegion: { country: 'HQ', seq: get().mapRegion.seq + 1 } } : {}),
      selectedBuildingId: next.data.sites.find((s)=>s.id===id)?.buildings.some((b)=>b.id===h.building) ? h.building : null,
      buildingFly: next.data.sites.find((s)=>s.id===id)?.buildings.some((b)=>b.id===h.building) ? { id: h.building, seq: (get().buildingFly?.seq ?? 0) + 1 } : null,
      selectedZoneKey: customerZones(next.data.sites.find((s)=>s.id===id) ?? {buildings:[]},next.data.companies).some((z)=>z.key===h.zone) ? h.zone : null })
    get().syncHash()
  },
  setSurface: (surface) => { if (surface === '3d' && !get().selectedSiteId) return; set({ surface, playing:false, timelineOpen:false, pending: null, transitioning: false, ...(surface === '3d' ? { campusPanelCollapsed: true } : {}) }); get().syncHash(true) },
  // Map markers, co-located campus choices and the list all enter the same 3D view.
  // Set selection and surface atomically so no stale campus flashes during lazy loading.
  enterSite3D: (id) => {
    if (!get().data?.sites.some((site) => site.id === id)) return
    set({ page:null, lesson:null, playing:false, timelineOpen:false, surface: '3d', view: 'site', selectedSiteId: id, detailTab: 'overview',
      selectedBuildingId: null, selectedZoneKey: null, buildingFly: null, hoverId: null,
      pending: null, transitioning: false, sheetOpen: false, campusPanelCollapsed: true, siteGoneNotice: null })
    get().syncHash(true)
  },
  setDetailTab: (detailTab) => { set({ detailTab }); get().syncHash() },
  setCampusPanelCollapsed: (collapsed) => {
    const playing=get().playing
    set({campusPanelCollapsed:collapsed,playing:false,timelineOpen:false})
    if(playing)get().syncHash()
  },
  mapFocusSeq: 0,
  focusSiteOnMap: (id) => {
    if (!get().data?.sites.some(site=>site.id===id)) return
    set({page:null,lesson:null,surface:'map',view:'site',selectedSiteId:id,detailTab:'overview',sheetOpen:false,
      selectedBuildingId:null,selectedZoneKey:null,buildingFly:null,hoverId:null,
      pending:null,transitioning:false,mapCamera:null,mapFocusSeq:get().mapFocusSeq+1,campusPanelCollapsed:compactScreen(),siteGoneNotice:null})
    get().syncHash(true)
  },
  setMapCamera: (mapCamera) => set({ mapCamera }),
  // 지역 단추 (북미·전체·…·본사): 지도에서 그 지역으로 날아감 ('본사'면 시드니 — 본사 카드를 누르면 3D 본사 화면)
  setMapRegion: (country) => {
    get().goGlobe()
    set({ mapRegion: { country, seq: get().mapRegion.seq + 1 }, sheetOpen: false })
    get().syncHash()
  },
  // 본사 3D 화면 (지도 본사 카드): 캠퍼스 선택을 풀고 3D 로 — 본사 건물 + 오른쪽 칸에 CEO·경영진 발언
  //   지역도 '본사'로 + 저장된 지도 시점을 지움 → 뒤로 가기로 지도에 돌아오면 늘 시드니 본사 (seq 는 그대로: 지금 지도를 날리지 않음)
  enterHq3D: () => {
    set({page:null,lesson:null, playing:false,timelineOpen:false,surface: '3d', view: 'hq', selectedSiteId: null, sheetOpen: false, hoverId: null, selectedBuildingId: null,
      buildingFly: null, selectedZoneKey: null, pending: null, transitioning: false, campusPanelCollapsed: false,
      mapRegion: { country: 'HQ', seq: get().mapRegion.seq }, mapCamera: null, hqCard: null })
    get().syncHash(true)
  },
  // 가운데 카드 열기 (탭을 안 주면 약속 탭 — 2026-10-23 사용자 요청 "약속이 먼저") · 닫기 — 둘 다 주소의 card 도 바꿈
  openHqCard: (card) => { set({ hqCard: { tab: 'promises', ...(card ?? {}) } }); get().syncHash() },
  closeHqCard: () => { set({ hqCard: null }); get().syncHash() },
  // 카드 안에서 탭 바꾸기: 사람 거르기(CEO 사진으로 연 카드)는 그대로, 펼친 약속(open)은 extra 로만 (발언 탭엔 필요 없음)
  setHqTab: (tab, extra = {}) => {
    const person = get().hqCard?.person
    set({ hqCard: { tab, ...(person ? { person } : {}), ...extra } })
    get().syncHash()
  },
  // 어느 화면(주가·뉴스 페이지, 다른 캠퍼스)에서든 본사 3D 화면으로 — ≡ 메뉴 '경영진 발언'(tab 없음)·'CEO 약속'(tab 'promises')
  showHq: (tab = null) => { get().enterHq3D(); if (tab) get().openHqCard({ tab }) },
  setLoadError: (err) => set({ loadError: err }),
  // src: '3d'(캔버스 속 물체) | 'dom'(라벨·목록 등 HTML, 기본값)
  setHover: (id, src = 'dom') => {
    hoverSeq++      // 순번이 바뀌면 그 전에 예약된 해제는 모두 무효
    hoverSrc = src
    if (get().hoverId !== id) set({ hoverId: id })
  },
  // "떠남" 처리용 (호버 깜빡임 방지 세 가지):
  //  1) 바로 지우지 않고 HOVER_CLEAR_MS 뒤에 지움 — 건물(캔버스)에서 그 건물의 라벨(HTML)로
  //     넘어가는 순간처럼 "떠남 → 진입"이 연달아 올 때 한 프레임 깜빡임을 없앰
  //  2) 그 사이 새 호버가 있었으면(순번이 바뀜) 지우지 않음
  //  3) 지금 호버를 건 출처·대상과 같을 때만 지움 — 다른 쪽의 늦은 떠남 이벤트가
  //     새 호버를 덮어쓰지 않게. 요청마다 타이머를 따로 둬서 서로의 예약을 취소하지도 않음
  clearHover: (id, src = 'dom') => {
    const seq = hoverSeq
    setTimeout(() => {
      if (hoverSeq === seq && hoverSrc === src && get().hoverId === id) set({ hoverId: null })
    }, HOVER_CLEAR_MS)
  },
  setTransitioning: (v) => set({ transitioning: v }),
  // 건물 고르기. fly=true 면 카메라도 그 건물로 이동 (패널·3D 클릭·공유 링크 — 개요 화면에선 건물이 작아
  // 고른 뒤에도 잘 안 보였고, 완성된 홀의 랙은 가까이 가야 보임). 3D 에서 같은 건물을 다시 누르면 선택 해제 (토글)
  //   휴대폰에서는 설명도 함께 닫음 — 작은 바가 열린 채 풀리면 캠퍼스 패널이 크게 올라옴 (둘러보기는 패널을 계속 씀)
  selectBuilding: (id, fly = false) => {
    const st = get()
    const next = id && st.selectedBuildingId === id && !fly ? null : id
    set({
      selectedBuildingId: next,
      ...(next ? { campusPanelCollapsed: false, playing:false, timelineOpen:false, detailTab:'overview' } : id && !st.tour && compactScreen() ? { campusPanelCollapsed: true } : {}),
      selectedZoneKey: next && customerKey(selectSelectedSite(st)?.buildings.find((b) => b.id === next)?.customer) !== st.selectedZoneKey ? null : st.selectedZoneKey,
      buildingFly: fly && next ? { id: next, seq: (st.buildingFly?.seq ?? 0) + 1 } : st.buildingFly,
    })
    get().syncHash()
  },
  selectZone: (key) => {
    const st = get(), site = selectSelectedSite(st)
    if (st.pending || !site || !customerZones(site, st.data.companies).some((z) => z.key === key)) return
    if (st.selectedZoneKey === key) return st.requestCampusHome()
    set({ selectedZoneKey: key, selectedBuildingId: null, buildingFly: null, hoverId: null, campusPanelCollapsed:false, playing:false, timelineOpen:false, detailTab:'overview' }); get().syncHash()
  },
  requestCampusHome: () => { if (!get().pending) { set({ cameraHomeSeq: get().cameraHomeSeq + 1, selectedBuildingId: null, buildingFly: null, hoverId: null, selectedZoneKey: null }); get().syncHash() } },
  // 목록에서 처음 자료를 열 때만 방문 기록 추가. 도해와 모형을 오가도 뒤로 한 번이면 목록.
  setLesson: (lesson) => {
    const st = get()
    if (st.page !== 'study' || (lesson !== null && !lessons.includes(lesson))) return
    if (!lesson && st.lesson && window.history.state?.fromStudy) {
      window.history.back()
      return
    }
    const opening = !st.lesson && !!lesson
    set({ lesson })
    get().syncHash(opening)
  },
  // 페이지 전환: null(지도) | 'portfolio' | 'stock' | 'news' | 'study'. at = 주가 차트 강조 날짜. 지도 상태(캠퍼스)는 그대로 둬서 돌아오면 복원
  //   fromTour = 투어가 연 페이지(사업 현황 전망 단계) → 투어를 끝내지 않음
  setPage: (page, at = null, { fromTour = false } = {}) => {
    if (get().tour && !fromTour) get().stopTour()
    set({ page: page ?? null, lesson: null, stockAt: page === 'stock' ? at : null, sheetOpen: false, playing: false })
    get().syncHash(true)
  },
  // 자동 투어: 시작 → 단계 이동 → 끝. 끝낼 땐 날짜·하늘을 기본으로 되돌림 (투어가 바꿔 둔 값이 남지 않게)
  startTour: () => { if (get().data) set({ mode:'site', timelineOpen:false, tour: { step: 0, seq: (get().tour?.seq ?? 0) + 1 }, playing: false }) },
  setTourStep: (step) => { const t = get().tour; if (t) set({ tour: { ...t, step } }) },
  stopTour: () => {
    const st = get()
    if (!st.tour) return
    set({ tour: null })
    if (st.skyMode !== 'live') st.setSkyMode('live') // 투어가 바꾼 하늘을 기본(지금)으로
    if (st.month !== st.asOfMonth) st.setMonth(st.asOfMonth)
  },
  setSkyMode: (mode) => { if (['day', 'dusk', 'night', 'live'].includes(mode)) { set({ skyMode: mode }); get().syncHash() } },
  setCampusDragMode: (mode) => { if (mode === 'rotate' || mode === 'pan') set({ campusDragMode: mode }) },

  // 전환 "요청" (애니메이션 포함) — UI 와 핀은 이것을 호출합니다
  requestSite: (id) => { if (get().data?.sites.some((s) => s.id === id) && !get().pending) set({ pending: { type: 'site', id } }) },
  requestGlobe: () => { if (!get().pending) { set({surface:'map'}); get().goGlobe() } },
  // 지구본에서 특정 지역(북미·유럽·아시아)으로 카메라 이동
  requestRegion: (lat, lng) => { if (!get().pending && get().view === 'globe') set({ pending: { type: 'region', lat, lng } }) },
  clearPending: () => set({ pending: null }),

  // 사이트 선택 → 캠퍼스 뷰로 (CameraRig 가 애니메이션 도중에 호출) (URL 해시도 갱신해 공유 가능하게)
  selectSite: (id) => {
    set({ detailTab: 'overview', sheetOpen: false, selectedSiteId: id, view: id ? 'site' : 'globe', hoverId: null, selectedBuildingId: null, buildingFly: null, selectedZoneKey: null, campusPanelCollapsed: compactScreen(), ...(id ? { siteGoneNotice: null } : {}) })
    get().syncHash()
  },
  goGlobe: () => {
    set({ page:null, lesson:null, playing:false, timelineOpen:false, pending: null, transitioning: false, surface: 'map', detailTab: 'overview', view: 'globe', selectedSiteId: null, hoverId: null, selectedBuildingId: null, buildingFly: null, selectedZoneKey: null })
    get().syncHash(true)
  },

  // 범례 클릭: 해당 상태만 강조 (다시 클릭하면 해제)
  toggleStatus: (status) => {
    const next = new Set(get().activeStatuses)
    next.has(status) ? next.delete(status) : next.add(status)
    set({ activeStatuses: next })
  },
  clearStatuses: () => set({ activeStatuses: new Set() }),

  // 회사 필터: 같은 회사를 다시 누르면 해제
  toggleCompany: (id) => {
    const next = new Set(get().activeCompanies)
    next.has(id) ? next.delete(id) : next.add(id)
    set({ activeCompanies: next })
    get().syncHash()
  },
  toggleGroup: (g) => {
    const next = new Set(get().activeGroups)
    next.has(g) ? next.delete(g) : next.add(g)
    set({ activeGroups: next })
  },
  clearCompanyFilters: () => { set({ activeCompanies: new Set(), activeGroups: new Set() }); get().syncHash() },
  setColorMode: (mode) => { set({ colorMode: mode }); get().syncHash() },
  setRankMetric: (metric) => set({ rankMetric: metric }),
  setLeftTab: (tab) => set({ leftTab: tab }),
  toggleContracts: () => set({ showContracts: !get().showContracts }),
  setHoverContract: (id) => set({ hoverContract: id }),
  clearHoverContract: (id) => { if (get().hoverContract === id) set({ hoverContract: null }) },
  // 일정 항목 클릭: 그 시점으로 이동하고 (사이트가 있으면) 그 사이트로
  jumpTo: (month, siteId) => {
    const st = get()
    st.setPlaying(false)
    st.setMonth(month)
    // 실제 지도 화면에선 지도를 그 캠퍼스로 옮기고, 3D 화면에선 그 캠퍼스 3D 로 이동
    if (siteId && siteId !== st.selectedSiteId) {
      if (st.surface === 'map') st.focusSiteOnMap(siteId)
      else st.requestSite(siteId)
    }
  },
  toggleSheet: () => set({ sheetOpen: !get().sheetOpen }),
  setCampusListOpen: (open) => set({ mapListCollapsed: !open, sheetOpen: open }),
  toggleCampusList: () => {
    const st = get()
    const overlay = window.innerWidth < 768 || (window.innerWidth <= 1100 && st.view === 'site')
    const open = overlay ? st.sheetOpen : !st.mapListCollapsed
    st.setCampusListOpen(!open)
  },
}))

// 셀렉터 기본값용 빈 배열 — `?? []` 를 쓰면 매번 새 배열이 생겨 무한 리렌더가 날 수 있어 항상 같은 배열을 씀
export const EMPTY = Object.freeze([])

// 선택된 사이트 객체를 편하게 꺼내는 셀렉터
export const selectSelectedSite = (s) =>
  s.data?.sites.find((x) => x.id === s.selectedSiteId) ?? null

// 상태 필터에 걸리는지 (필터가 없으면 항상 true)
export function isStatusActive(activeStatuses, status) {
  return activeStatuses.size === 0 || activeStatuses.has(status)
}

// 사이트가 회사·그룹 필터를 통과하는지
export function isCompanyActive(state, site) {
  const { activeCompanies, activeGroups, data } = state
  if (activeCompanies.size && !activeCompanies.has(site.primary)) return false
  if (activeGroups.size) {
    const group = data?.companies.find((c) => c.id === site.primary)?.group
    if (!activeGroups.has(group)) return false
  }
  return true
}

// 상태·회사·그룹 필터를 모두 통과하는지
export function isSiteActive(state, site) {
  return isStatusActive(state.activeStatuses, site.status) && isCompanyActive(state, site)
}

export { STATUS }
