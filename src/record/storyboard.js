// =============================================================
// 영상 스토리보드 — 장면(shot)과 자막(card)을 시간표로 정의합니다.
// 숫자(초)만 고치면 영상 길이·순서·자막이 바뀝니다.
// 카메라는 각 장면의 진행률 p(0~1) 에 대한 함수라서 같은 시각엔 항상 같은 화면이 나옵니다.
// =============================================================

import { totalsAt, monthLabel, toMonth } from '../data/timeline.js'
import { asOfMonth } from '../data/view.js'
import { fmtMw, fmtMetric } from '../data/format.js'
import { latestMetric } from '../data/reportedMetrics.js'
import { statusNames } from '../ui/campusStatus.js'

export const DURATION = 34 // 전체 길이(초)

// type: 'globe' = 지구본, 'site' = 캠퍼스
// fadeIn/fadeOut: 장면 시작/끝에 배경색으로 페이드(초)
// date: { from: 'YYYY-MM' } 을 주면 그 장면 동안 타임라인 날짜가 그 달부터 기준일까지 흘러감 (없으면 기준일)
// cam: 지구본 장면의 카메라. 화면 모양(wide 16:9 · tall 9:16)마다 from → to. 뜻은 globeFrame.js 의 placeGlobeCamera
//   lat·lng = 카메라 아래의 땅, alt = 높이 배율(작을수록 지구본이 큼), x·y = 자리 옮김(오른쪽·아래로 화면의 몇 배), hold = 그 사이트를 붙들어 둘 화면 높이
// ranking: true 면 오른쪽에 회사 확보 전력 순위 오버레이
export const SHOTS = [
  // 1) 지구본: 태평양 쪽에서 북미로 천천히 돌아옴
  { t0: 0, t1: 6.5, type: 'globe', fadeIn: 0.4, date: { from: '2024-01' }, cam: {
    wide: { from: { lat: 30, lng: -165, alt: 0.8, x: 0.17, y: 0.05 }, to: { lat: 38, lng: -102, alt: 0.74, x: 0.13, y: 0.04 } },
    tall: { from: { lat: 30, lng: -165, alt: 0.72, y: 0.05 }, to: { lat: 38, lng: -102, alt: 0.66, y: 0.05 } },
  } },
  // 2) Childress 로 날아 들어감
  { t0: 6.5, t1: 9, type: 'globe', fly: 'childress', fadeOut: 0.45, cam: {
    wide: { from: { lat: 38, lng: -102, alt: 0.74, x: 0.13, y: 0.04 }, to: { height: 0.8 } },
    tall: { from: { lat: 38, lng: -102, alt: 0.66, y: 0.05 }, to: { height: 0.8 } },
  } },
  // 3) Childress 캠퍼스 한 바퀴
  { t0: 9, t1: 19.5, type: 'site', site: 'childress', orbit: { az0: 0.55, az1: 1.45, polar0: 0.98, polar1: 0.9, dist0: 1.08, dist1: 0.92 }, fadeIn: 0.45, fadeOut: 0.45 },
  // 4) Sweetwater 1 캠퍼스
  { t0: 19.5, t1: 28, type: 'site', site: 'sweetwater-1', orbit: { az0: 1.2, az1: 0.45, polar0: 0.92, polar1: 0.98, dist0: 0.82, dist1: 0.7 }, fadeIn: 0.45, fadeOut: 0.45 },
  // 5) 지구본으로 빠져나오며 전체 정리. 텍사스 핀은 마무리 카드 위에 붙들어 둠
  { t0: 28, t1: DURATION, type: 'globe', fadeIn: 0.45, cam: {
    wide: { from: { lat: 34, lng: -101, alt: 0.25 }, to: { lat: 10, lng: -106, alt: 0.5 }, hold: { site: 'childress', y: [0.40, 0.43] } },
    tall: { from: { lat: 34, lng: -101, alt: 0.25 }, to: { lat: 15, lng: -106, alt: 0.5 }, hold: { site: 'childress', y: [0.32, 0.38] } },
  } },
]

// 자막 카드. kind: 'title'(큰 제목) | 'header'(장면 제목) | 'caption'(아래 자막) | 'outro'
// tone: 상태색 점 (건물 상태 이름 / pending)
// 숫자·상태·목표 날짜는 모두 자료에서 계산 (2026-10-28, 상태와 목표는 2026-12-24부터)
//   건물 상태는 3D 화면·사이트 상태 줄과 같은 '확인 기록' 값(data.sites)을 씀. 원본(raw)의 단계를 읽으면 목표 달이 되는 순간
//   '가동'·'폐쇄 완료'가 되어, 2026년 12월에 '채굴동 0MW' 라는 자막이 나왔음
//   아직 일어나지 않은 일은 '목표'라는 말과 날짜를 함께 적음
// data: viewInfra(원본, 기준일의 달) · 결과는 녹화 화면(RecordDirector · overlay)과 내레이션 검사가 같이 씀
const gw = (mw) => fmtMw(mw).replace(' ', '')   // 영상 자막은 붙여 씀: 5.6GW · 750MW
const dotMonth = (ym) => String(ym).slice(0, 7).replace('-', '.')   // '2026-05-01' → '2026.05'
// 발표된 정밀도 그대로: '2027-01' → 2027년 1월 / Jan 2027 · '2027-Q4' → 2027년 4분기 / Q4 2027
function whenText(when, lang) {
  const [y, rest] = String(when).split('-')
  if (!rest) return lang === 'ko' ? `${y}년` : y
  if (rest[0] === 'Q') return lang === 'ko' ? `${y}년 ${rest[1]}분기` : `${rest} ${y}`
  return monthLabel(toMonth(`${y}-${rest}`), lang)
}
// 여러 건물에 같은 목표가 있을 때만 그 날짜 (다르면 한 자막으로 묶어 말할 수 없음)
function sharedTarget(buildings, status) {
  const all = new Set(buildings.map((b) => b.targets.find((p) => p.status === status)?.from))
  return all.size === 1 ? [...all][0] : undefined
}
// 'Horizon 2 시운전 · 3-4 건설중' — 번호 순서로, 상태가 같은 이웃끼리 묶음
function horizons(buildings, word, dash) {
  const runs = []
  for (const b of buildings) {
    const n = b.id.replace('horizon-', ''), last = runs.at(-1)
    if (last?.status === b.status) last.to = n
    else runs.push({ status: b.status, from: n, to: n })
  }
  return 'Horizon ' + runs.map((r) => `${r.from === r.to ? r.from : r.from + dash + r.to} ${word(r.status)}`).join(' · ')
}

// 자막들이 t0-t1 을 글 길이에 비례해 나눠 가짐 → 읽는 빠르기가 고르고, 글이 길어진 자막이 시간을 더 받음
//   빠르기의 한도(1초에 한국어 12자, 영어 17자)는 storyboard.test.js 가 검사
function captions(t0, t1, list) {
  const total = list.reduce((n, [, text]) => n + text.length, 0)
  let at = t0
  return list.map(([tone, text]) => {
    const from = at
    at += (t1 - t0) * text.length / total
    return { t0: from, t1: at, kind: 'caption', tone, text }
  })
}

function cardFacts(data) {
  const { raw } = data
  const total = totalsAt(data.observedRaw, asOfMonth(raw.as_of))
  const site = (id) => data.sites.find((s) => s.id === id)
  const ch = site('childress'), hall = (id) => ch.buildings.find((b) => b.id === id)
  const metrics = data.companies[0]?.metrics ?? []
  const metric = (key) => latestMetric(metrics, key)   // 이력 중 가장 최근 값 (옛 값이 앞에 있어도)
  return {
    asOf: raw.as_of, sites: total.sites, secured: gw(total.secured),
    ch, h1: hall('horizon-1'), h24: ['horizon-2', 'horizon-3', 'horizon-4'].map(hall), miners: hall('miners'),
    sw: site('sweetwater-1'), sw2: site('sweetwater-2'),
    arr: metric('contracted_arr_usd_bn'), backlog: metric('contracted_backlog_usd_bn'), gpus: metric('gpus_total'),
  }
}

// labels: 상태 이름표 (i18n 의 status) — 사이트의 상태 줄과 같은 말을 쓰도록 부르는 쪽이 넘김
export function buildCards(data, lang, labels) {
  const f = cardFacts(data)
  const ko = lang === 'ko'
  const names = statusNames(labels, ko)
  const word = (status) => ko ? names[status] : names[status].toLowerCase()
  const when = (x) => whenText(x, lang)
  // 뒤에 붙는 목표: ' — 2027년 1월 납품 목표' / ' — Jan 2027 delivery target' (발표된 목표가 없으면 아무것도 안 붙임)
  const target = (date, koWord, enWord) => date ? ` — ${when(date)} ${ko ? koWord + ' 목표' : enWord + ' target'}` : ''
  // 장면 제목: 'Childress, Texas' — 한국어 영상도 지명·명칭은 원문 그대로 (2026-10-28 사용자 지시)
  //   'Texas (Fisher County)' 처럼 괄호로 붙은 카운티는 뺌 (제목은 짧게)
  const place = (s) => `${s.name}, ${String(s.region).replace(/\s*\(.*\)$/, '')}`
  // 회사 지표 한 줄 (한국어 '계약 ARR $4bn' · 영어 '$4bn contracted ARR') — 지표가 없으면 그 줄을 뺌
  const stat = (x, label) => x && (ko ? `${label} ${fmtMetric(x, 'ko')}` : `${fmtMetric(x, 'en')} ${label}`)
  // 총 GPU 는 설치한 것과 주문한 것을 더한 수 (회사 지표의 이름과 같게)
  const gpuText = f.gpus && (ko ? `GPU ~${Math.round(f.gpus.value / 1e4)}만(설치+주문)` : `~${Math.round(f.gpus.value / 1000)}k GPUs incl. orders`)
  const { h1, h24, miners, sw, sw2 } = f, phase1 = sw.buildings.find((b) => b.id === 'sw1-phase1')
  const h1On = h1.phases.findLast((p) => p.status === h1.status).from
  const swOn = sw.substation.dates.energized, hub = gw(sw.grid_mw + sw2.grid_mw)
  const h24Text = horizons(h24, word, ko ? '-' : '–') + target(sharedTarget(h24, 'operating'), '납품', 'delivery')
  // 채굴동의 목표는 '회사 전체가 2026-12-31 까지 전환을 대체로 마침'이고 차일드레스의 날짜는 발표되지 않음
  //   (research.json miners-status-target) → 이 부지의 폐쇄 날짜처럼 읽히지 않게 회사 목표·연말로만 적음
  const minersOff = sharedTarget([miners], 'retired'), offText = !minersOff ? '' : !minersOff.endsWith('-12') ? when(minersOff)
    : ko ? `${minersOff.slice(0, 4)}년 말` : `end-${minersOff.slice(0, 4)}`
  const sw2Target = sw2.substation.dates.target
  // 마무리 카드의 지표: 값마다 발표된 때가 달라 날짜를 따로 적음 (카드의 기준일은 자료 전체의 기준일)
  const stats = [[f.arr, stat(f.arr, ko ? '계약 ARR' : 'contracted ARR')], [f.backlog, stat(f.backlog, ko ? '계약 잔액' : 'contracted backlog')], [f.gpus, gpuText]].filter(([x]) => x)
  const statDate = ([x]) => ko ? `${/^\d{4}-\d{2}/.test(x.as_of) ? dotMonth(x.as_of) : when(x.as_of)} 기준` : `as of ${when(x.as_of)}`
  return [
    { t0: 0.6, t1: 6.3, kind: 'title', ...(ko
      ? { title: 'IREN 데이터센터 현황', sub: `비트코인 채굴에서 AI 클라우드로 · ${f.sites}개 사이트 ${f.secured} (${dotMonth(f.asOf)} 기준)` }
      : { title: 'IREN Data Center Map', sub: `From bitcoin mining to AI cloud · ${f.sites} sites, ${f.secured} (as of ${when(f.asOf.slice(0, 7))})` }) },
    { t0: 9.4, t1: 19.2, kind: 'header', title: place(f.ch), sub: ko
      ? `계통 ${gw(f.ch.grid_mw)} · 자사 변전소 ${f.ch.substation.voltage}`
      : `${gw(f.ch.grid_mw)} grid · own ${f.ch.substation.voltage} substation` },
    ...captions(9.6, 19.3, [
      [h1.status, `Horizon 1 ${word(h1.status)} — ${h1.customer} (${ko ? dotMonth(h1On) : when(h1On.slice(0, 7))})`],
      [h24[0].status, h24Text],
      // 채굴동 전력은 근사치라 '약'
      [miners.status, ko
        ? `채굴동 약 ${gw(miners.gross_mw)} ${word(miners.status)}${offText && ` — 회사 목표 ${offText}`}`
        : `Mining halls ~${gw(miners.gross_mw)} ${word(miners.status)}${offText && ` — company target ${offText}`}`],
    ]),
    { t0: 19.9, t1: 27.8, kind: 'header', title: place(sw), sub: ko
      ? `${gw(sw.grid_mw)} 변전소 통전 완료 (${dotMonth(swOn)})`
      : `${gw(sw.grid_mw)} substation energized (${when(swOn.slice(0, 7))})` },
    ...captions(20.2, 27.8, [
      [phase1.status, (ko
        ? `1단계 ${gw(phase1.gross_mw)} ${word(phase1.status)}`
        : `Phase 1, ${gw(phase1.gross_mw)} ${word(phase1.status)}`) + target(sharedTarget([phase1], 'operating'), '납품', 'delivery')],
      [sw2.status, ko
        ? `Sweetwater 2와 합쳐 확보 ${hub} — 2는 ${word(sw2.status)}${sw2Target ? `, ${when(sw2Target)} 통전 목표` : ''}`
        : `${hub} secured with Sweetwater 2 — 2 is ${word(sw2.status)}${sw2Target ? `, ${when(sw2Target)} energization target` : ''}`],
    ]),
    { t0: 29.0, t1: DURATION, kind: 'outro', url: 'iren-3d.vercel.app', stats: stats.map(([, text]) => text), statDates: stats.map(statDate), ...(ko
      ? { title: `확보 전력 ${f.secured}`, note: `비공식 · 공개자료 기반 · 투자 조언 아님 · ${f.asOf.replaceAll('-', '.')} 기준` }
      : { title: `${f.secured} secured power`, note: `Unofficial · public sources · not investment advice · as of ${f.asOf}` }) },
  ]
}

// 링크 미리보기(public/og.jpg) 카드 문구 — 그림은 자료가 바뀌어도 그대로 남으므로 숫자·날짜·상태를 적지 않음
//   (예전 그림의 '10개 사이트'·'2024~2028'·'70 MW' 라벨은 사이트가 바뀐 뒤에도 남아 있었음). 이름과 설명은 index.html 의 og:title 과 같게
export const OG_CARD = {
  ko: { title: 'IREN Research', sub: '3D 캠퍼스와 매출 분석', note: '사업 구성도 · 실제 배치와 다름' },
  en: { title: 'IREN Research', sub: '3D campuses and revenue', note: 'Illustrative layout' },
}
// 링크 미리보기의 구도: 작은 크기로 봐도 건물이 보이게 영상보다 다가가고, 왼쪽 위 카드를 피해 캠퍼스를 오른쪽 아래로 밈 (화면 폭·높이 비율)
export const OG_VIEW = { dist: 0.72, x: 0.09, y: 0.07 }

// 내레이션(읽을 문장) — scripts/narrate/narrate.mjs 가 Qwen3-TTS 'Sohee' 목소리로 만들어 영상에 입힘
//   자막 조각을 그대로 읽으면 어색해서 말로 읽기 좋게 따로 씀. 사실은 그 시간대 자막과 같아야 함
//   규칙(narration.test.js 가 검사): 숫자는 그 시간 화면 자막에 있는 것만 · 회사·지명은 한글(IREN = 아이렌)
//   t0 = 가장 이른 시작, t1 = 늦어도 끝날 시각. 넘치면 최대 1.15배 빠르게, 그래도 넘치면 오류 → 문장을 줄임
//   영어 내레이션은 아직 없음 (en 이 없으면 영어 영상은 소리 없이 만듦)
export const NARRATION = {
  ko: [
    { t0: 0.7, t1: 6.4, say: '아이렌 데이터센터 현황입니다. 비트코인 채굴에서 AI 클라우드로 바뀌고 있습니다.' },
    { t0: 9.4, t1: 14.4, say: '차일드레스의 호라이즌 1은 마이크로소프트에 인도됐습니다.' },
    { t0: 14.4, t1: 19.5, say: '호라이즌 2에서 4는 내년 1월 납품 목표, 채굴동은 폐쇄 중입니다.' },   // '2027년 1월'은 5.1초 칸에 1.15배로도 빠듯해 '내년'으로 줄임
    { t0: 19.9, t1: 27.9, say: '스위트워터 1은 1.4기가와트 변전소가 통전됐고, 1단계 300메가와트를 짓고 있습니다.' },
    { t0: 28.4, t1: DURATION, say: '확보 전력은 5.6기가와트입니다. 비공식 자료이며, 투자 조언이 아닙니다.' },
  ],
}

// ---- 시간 보간 도우미 ----
export const clamp01 = (x) => Math.min(1, Math.max(0, x))
export const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
export const lerp = (a, b, k) => a + (b - a) * k

export function shotAt(t) {
  return SHOTS.find((s) => t >= s.t0 && t < s.t1) ?? SHOTS[SHOTS.length - 1]
}

// 장면 경계의 페이드 정도(0=선명, 1=배경색으로 가림)
export function fadeAt(t) {
  const s = shotAt(t)
  let f = 0
  if (s.fadeIn) f = Math.max(f, 1 - clamp01((t - s.t0) / s.fadeIn))
  if (s.fadeOut) f = Math.max(f, clamp01((t - (s.t1 - s.fadeOut)) / s.fadeOut))
  return f
}
