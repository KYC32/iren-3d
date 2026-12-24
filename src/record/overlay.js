// =============================================================
// 영상 위 2D 오버레이: 3D 라벨(투영) + 자막 카드 + 페이드
// HTML 라벨은 캔버스 캡처에 찍히지 않으므로, 영상에서는 2D 캔버스에 직접 그립니다.
// 색·모양은 웹앱 UI(파스텔 패널, 상태색 점)와 맞췄습니다.
// =============================================================
import { styleOf, PENDING_COLOR } from '../data/statusStyle.js'
import { clamp01, easeInOut } from './storyboard.js'
import { PIN_HEAD, placeLabels } from './globeFrame.js'

const FONT = '"Apple SD Gothic Neo", "Pretendard", "Noto Sans KR", sans-serif'
const TEXT = '#16213a'
const MUTED = '#6b7591'
const BG = '#f2efe7' // 페이드 색 = 지구본 장면의 종이색
const INK = '#192b25', PAPER = '#fffdf7' // 지구본 핀의 테두리와 선 · 머리 안쪽 고리

function rr(o, x, y, w, h, r) {
  o.beginPath()
  o.roundRect(x, y, w, h, r)
}

function toneColor(tone) {
  return tone === 'pending' ? PENDING_COLOR : styleOf(tone).color
}

// 글이 t1 에 맞춰 0.35초 동안 사라지는 정도 (1 → 0)
export const fadeOut = (t, t1) => 1 - easeInOut(clamp01((t - (t1 - 0.35)) / 0.35))

function pillWidth(o, u, { text, sub }) {
  o.font = `700 ${15 * u}px ${FONT}`
  const tw = o.measureText(text).width
  o.font = `500 ${13 * u}px ${FONT}`
  return tw + (sub ? o.measureText(sub).width + 8 * u : 0) + 34 * u
}

// 3D 위치 위에 붙는 알약 모양 라벨 (점 + 이름 + 보조 텍스트)
export function drawPill(o, x, y, u, { color, text, sub, alpha = 1 }) {
  o.save()
  o.globalAlpha = alpha
  const w = pillWidth(o, u, { text, sub })
  o.font = `700 ${15 * u}px ${FONT}`
  const tw = o.measureText(text).width
  const h = 30 * u
  // 화면 가장자리에서 잘리지 않게 안쪽으로 붙임
  const margin = 12 * u
  const left = Math.min(Math.max(x - w / 2, margin), o.canvas.width - w - margin)
  const top = y - h / 2
  o.shadowColor = 'rgba(30,45,90,0.16)'
  o.shadowBlur = 10 * u
  o.shadowOffsetY = 3 * u
  o.fillStyle = 'rgba(255,255,255,0.95)'
  rr(o, left, top, w, h, h / 2)
  o.fill()
  o.shadowColor = 'transparent'
  o.fillStyle = color
  o.beginPath()
  o.arc(left + 15 * u, y, 5 * u, 0, Math.PI * 2)
  o.fill()
  o.fillStyle = TEXT
  o.textBaseline = 'middle'
  o.font = `700 ${15 * u}px ${FONT}`
  o.fillText(text, left + 26 * u, y + 0.5 * u)
  if (sub) {
    o.fillStyle = MUTED
    o.font = `500 ${13 * u}px ${FONT}`
    o.fillText(sub, left + 26 * u + tw + 8 * u, y + 0.5 * u)
  }
  o.restore()
}

// ---------- 지구본의 핀과 이름표 ----------
// pins: globeFrame.projectPin 의 결과 + { color(상태색), pulse(고리 진행 0-1), grow(나타나는 정도 0-1), named(이름표가 달림) }
//   막대를 모두 그린 뒤 머리를 먼 것부터 그리고, 이름표가 달린 핀의 머리는 맨 위에 둠 → 이름표의 선이 늘 제 핀에 닿음
//   머리 = 상태색 + 종이색 고리 + 짙은 테두리 → 회색(계획)도 종이색 육지 위에서 읽히고, 색 말고는 모두 같음
export function drawPins(o, pins, u) {
  o.save()
  for (const p of pins) {
    if (p.pulse >= 1) continue
    o.beginPath()
    p.ring(PIN_HEAD * (1 + p.pulse * 2.3)).forEach(([x, y], i) => (i ? o.lineTo(x, y) : o.moveTo(x, y)))
    o.closePath()
    o.fillStyle = o.strokeStyle = p.color
    o.lineWidth = 2 * u
    o.globalAlpha = 0.2 * (1 - p.pulse) * p.shown * p.grow
    o.fill()
    o.globalAlpha = 0.9 * (1 - p.pulse) * p.shown * p.grow
    o.stroke()
  }
  const order = [...pins].sort((a, b) => !!a.named - !!b.named || a.y0 - b.y0)
  const top = (p) => p.y0 + (p.y - p.y0) * p.grow
  o.strokeStyle = INK
  o.lineWidth = 2.6 * u
  for (const p of order) {
    o.globalAlpha = p.shown * p.grow
    o.beginPath(); o.moveTo(p.x, p.y0); o.lineTo(p.x, top(p)); o.stroke()
  }
  for (const p of order) {
    const y = top(p), r = PIN_HEAD * u * p.grow
    o.globalAlpha = p.shown * p.grow
    for (const [size, color] of [[r + 2 * u, INK], [r + 0.6 * u, PAPER], [r - 2 * u, p.color]]) {
      o.fillStyle = color
      o.beginPath(); o.arc(p.x, y, Math.max(0, size), 0, Math.PI * 2); o.fill()
    }
  }
  o.restore()
}

// items: { x, y(핀 머리), left, alpha, color, text, sub }. 핀 옆에 두고 가는 선으로 이음
export function drawPinLabels(o, items, u) {
  for (const p of items) p.w = pillWidth(o, u, p)
  for (const p of placeLabels(items, u)) {
    // 핀이 화면 가장자리로 나가면 이름표도 함께 옅어짐 (잘린 채 남거나 갑자기 사라지지 않게)
    const near = Math.min(p.bx, o.canvas.width - p.bx - p.w, p.by - 15 * u, o.canvas.height - p.by - 15 * u)
    p.alpha *= clamp01((near - 6 * u) / (60 * u))
    if (p.alpha <= 0) continue
    o.save()
    o.globalAlpha = p.alpha * 0.85
    o.strokeStyle = INK
    o.lineWidth = 1.4 * u
    o.beginPath(); o.moveTo(p.x, p.y); o.lineTo(p.left ? p.bx + p.w - 4 * u : p.bx + 4 * u, p.by); o.stroke()
    o.restore()
    drawPill(o, p.bx + p.w / 2, p.by, u, p)
  }
}

// 링크 미리보기(OG) 카드: 사이트의 워드마크 + 한 줄 설명 + 모형 안내. 사이트처럼 각진 종이색 판, 작은 미리보기에서도 읽히게 크게
function drawOgCard(o, H, c) {
  const u = H / 630
  const x = 40 * u, y = 40 * u, pad = 30 * u
  const [brand, ...rest] = c.title.split(' ')
  o.save()
  o.textBaseline = 'alphabetic'
  const fonts = { brand: `800 ${66 * u}px ${FONT}`, rest: `400 ${44 * u}px ${FONT}`, sub: `600 ${34 * u}px ${FONT}`, note: `500 ${24 * u}px ${FONT}` }
  const width = (key, text) => { o.font = fonts[key]; return o.measureText(text).width }
  const bw = width('brand', brand), gap = 14 * u
  const w = Math.max(bw + gap + width('rest', rest.join(' ')), width('sub', c.sub), width('note', c.note)) + pad * 2
  const h = 212 * u
  o.fillStyle = '#fffefa'
  o.fillRect(x, y, w, h)
  o.strokeStyle = '#d7ddd6'
  o.lineWidth = u
  o.strokeRect(x, y, w, h)
  const write = (key, color, text, dx, dy) => { o.font = fonts[key]; o.fillStyle = color; o.fillText(text, x + pad + dx, y + dy * u) }
  write('brand', '#192b25', brand, 0, 82)
  write('rest', '#596861', rest.join(' '), bw + gap, 82)
  write('sub', '#192b25', c.sub, 0, 138)
  write('note', '#596861', c.note, 0, 182)
  o.restore()
}

// 시간 t 의 자막 카드들 그리기
// cards: storyboard.buildCards(data, lang) — 숫자는 자료에서 계산한 것 · og: storyboard.OG_CARD[lang]
export function drawCards(o, t, W, H, format, cards, og) {
  if (format === 'og') return drawOgCard(o, H, og)
  const u = Math.min(W, H) / 1080 // 1080 기준 크기 단위
  const shorts = format === 'shorts'
  for (const c of cards) {
    if (t < c.t0 || t > c.t1) continue
    const a = easeInOut(clamp01((t - c.t0) / 0.45)) * (c.kind === 'outro' ? 1 : fadeOut(t, c.t1)) // 마무리 카드는 끝까지 둠 (영상이 멈춘 화면으로 남음)
    if (a <= 0) continue
    const rise = (1 - a) * 18 * u
    o.save()
    o.globalAlpha = a

    if (c.kind === 'title' || c.kind === 'header') {
      // 왼쪽 위 제목 패널
      const big = c.kind === 'title' ? 64 : 50
      const x = shorts ? 64 * u : 80 * u
      const y = (shorts ? 190 : 80) * u + rise
      o.font = `800 ${big * u}px ${FONT}`
      const tw = o.measureText(c.title).width
      o.font = `500 ${26 * u}px ${FONT}`
      const sw = o.measureText(c.sub).width
      const w = Math.min(W - x * 2, Math.max(tw, sw) + 64 * u)
      const h = (big + 26 + 70) * u
      o.shadowColor = 'rgba(30,45,90,0.12)'
      o.shadowBlur = 24 * u
      o.fillStyle = 'rgba(255,255,255,0.93)'
      rr(o, x, y, w, h, 22 * u)
      o.fill()
      o.shadowColor = 'transparent'
      o.fillStyle = styleOf('operating').color
      rr(o, x, y, 8 * u, h, 4 * u)
      o.fill()
      o.textBaseline = 'alphabetic'
      o.fillStyle = TEXT
      o.font = `800 ${big * u}px ${FONT}`
      o.fillText(c.title, x + 34 * u, y + (big + 18) * u)
      o.fillStyle = MUTED
      o.font = `500 ${26 * u}px ${FONT}`
      o.fillText(c.sub, x + 34 * u, y + (big + 18 + 44) * u)
    }

    if (c.kind === 'caption') {
      // 아래쪽 자막 (쇼츠는 하단 UI 를 피해 화면 62% 높이)
      o.font = `700 ${34 * u}px ${FONT}`
      // 한 줄로 안 들어가면(세로 영상·영어) ' — ' 에서 두 줄로 나눔
      const room = W - 180 * u
      const lines = o.measureText(c.text).width > room ? c.text.split(/ (?=— )/) : [c.text]
      const tw = Math.max(...lines.map((s) => o.measureText(s).width))
      const w = Math.min(W - 80 * u, tw + 100 * u)
      const h = (34 + 44 * lines.length) * u
      const x = (W - w) / 2
      const y = (shorts ? H * 0.62 : H - 150 * u) + rise
      o.shadowColor = 'rgba(30,45,90,0.16)'
      o.shadowBlur = 20 * u
      o.fillStyle = 'rgba(255,255,255,0.95)'
      rr(o, x, y, w, h, 39 * u)
      o.fill()
      o.shadowColor = 'transparent'
      o.fillStyle = toneColor(c.tone)
      o.beginPath()
      o.arc(x + 42 * u, y + 39 * u, 11 * u, 0, Math.PI * 2)
      o.fill()
      o.fillStyle = TEXT
      o.textBaseline = 'middle'
      lines.forEach((s, i) => o.fillText(s, x + 66 * u, y + (40 + 44 * i) * u, room))
    }

    if (c.kind === 'outro') {
      // 화면 아래쪽 정리 카드 (위쪽은 지구본의 핀과 이름표 자리 — 카드가 덮지 않는지 globe.test.js 가 검사)
      const w = Math.min(W - 120 * u, 900 * u)
      const h = 420 * u
      const x = (W - w) / 2
      const y = (shorts ? H * 0.5 : H - h - 70 * u) + rise
      o.shadowColor = 'rgba(30,45,90,0.14)'
      o.shadowBlur = 30 * u
      o.fillStyle = 'rgba(255,255,255,0.95)'
      rr(o, x, y, w, h, 28 * u)
      o.fill()
      o.shadowColor = 'transparent'
      o.textAlign = 'center'
      o.textBaseline = 'alphabetic'
      o.fillStyle = TEXT
      o.font = `800 ${66 * u}px ${FONT}`
      o.fillText(c.title, W / 2, y + 108 * u)
      // 지표 3개를 알약으로
      const tones = ['pending', 'operating', 'commissioning']
      o.font = `700 ${28 * u}px ${FONT}`
      const widths = c.stats.map((s) => o.measureText(s).width + 70 * u)
      const gap = 16 * u
      const total = widths.reduce((n, v) => n + v, 0) + gap * (c.stats.length - 1)
      const scale = Math.min(1, (w - 60 * u) / total)
      let cx = W / 2 - (total * scale) / 2
      c.stats.forEach((s, i) => {
        const pw = widths[i] * scale, ph = 58 * u
        o.fillStyle = '#f2f4fa'
        rr(o, cx, y + 150 * u, pw, ph, ph / 2)
        o.fill()
        o.fillStyle = toneColor(tones[i])
        o.beginPath()
        o.arc(cx + 26 * u * scale, y + 150 * u + ph / 2, 8 * u, 0, Math.PI * 2)
        o.fill()
        o.fillStyle = TEXT
        o.textAlign = 'left'
        o.textBaseline = 'middle'
        o.font = `700 ${28 * u * scale}px ${FONT}`
        o.fillText(s, cx + 44 * u * scale, y + 150 * u + ph / 2 + u)
        // 그 값의 날짜는 알약 바로 아래 작게
        o.fillStyle = MUTED
        o.textAlign = 'center'
        o.font = `500 ${20 * u}px ${FONT}`
        o.fillText(c.statDates[i], cx + pw / 2, y + 228 * u)
        cx += pw + gap * scale
      })
      o.textAlign = 'center'
      o.textBaseline = 'alphabetic'
      o.fillStyle = '#2f6bed'
      o.font = `800 ${40 * u}px ${FONT}`
      o.fillText(c.url, W / 2, y + 300 * u)
      o.fillStyle = MUTED
      o.font = `500 ${21 * u}px ${FONT}`
      o.fillText(c.note, W / 2, y + 360 * u)
    }
    o.restore()
  }
}

// 이 장면이 어느 달의 기록인지: '2026-12 기록' (사이트 아래쪽 날짜 단추와 같은 말). 가로 영상은 왼쪽 아래(자막 줄 위), 세로 영상은 자막 아래
//   (제목 패널 아래에 두면 세로 영상의 지구본 장면에서 캐나다 이름표를 가림)
export function drawStamp(o, text, W, H, format, alpha = 1) {
  if (alpha <= 0) return
  const u = Math.min(W, H) / 1080
  const shorts = format === 'shorts', h = 44 * u
  o.save()
  o.globalAlpha = alpha
  o.font = `600 ${24 * u}px ${FONT}`
  // 숫자를 한 자씩 같은 너비의 칸에 놓음 → 달이 흘러도 글자와 판이 좌우로 떨리지 않음
  const digit = Math.max(...[...'0123456789'].map((ch) => o.measureText(ch).width))
  const cells = text.split(/(\d)/).filter(Boolean).map((s) => ({ s, w: /^\d$/.test(s) ? digit : o.measureText(s).width }))
  const w = cells.reduce((n, c) => n + c.w, 0) + 36 * u
  const x = shorts ? (W - w) / 2 : 80 * u, y = shorts ? H * 0.62 + 146 * u : H - 214 * u
  o.fillStyle = 'rgba(255,255,255,0.92)'
  rr(o, x, y, w, h, 10 * u)
  o.fill()
  o.fillStyle = MUTED
  o.textAlign = 'center'
  o.textBaseline = 'middle'
  let cx = x + 18 * u
  for (const c of cells) { o.fillText(c.s, cx + c.w / 2, y + h / 2 + u); cx += c.w }
  o.restore()
}

// 장면 전환 페이드: 배경색으로 덮기
export function drawFade(o, W, H, f) {
  if (f <= 0) return
  o.save()
  o.globalAlpha = f
  o.fillStyle = BG
  o.fillRect(0, 0, W, H)
  o.restore()
}

// 회사 순위 오버레이 (오른쪽 위): rows = companyRanking(...) 결과, byId = 회사 정보
export function drawRanking(o, rows, byId, W, H, { title, dateLabel, lang = 'ko', top = 6 } = {}) {
  if (!rows.length) return
  const u = Math.min(W, H) / 1080
  const shorts = H > W
  const w = (shorts ? 900 : 560) * u
  const rowH = 46 * u
  const list = rows.slice(0, top)
  const h = (92 + list.length * 46 + 16) * u
  const x = shorts ? (W - w) / 2 : W - w - 70 * u
  const y = shorts ? H * 0.70 : 260 * u
  const max = Math.max(1, ...list.map((r) => r.secured))
  o.save()
  o.shadowColor = 'rgba(30,45,90,0.12)'
  o.shadowBlur = 24 * u
  o.fillStyle = 'rgba(255,255,255,0.94)'
  o.beginPath(); o.roundRect(x, y, w, h, 22 * u); o.fill()
  o.shadowColor = 'transparent'
  o.textBaseline = 'alphabetic'
  o.fillStyle = TEXT
  o.font = `800 ${28 * u}px ${FONT}`
  o.fillText(title ?? (lang === 'ko' ? '확보 전력 순위' : 'Secured power ranking'), x + 28 * u, y + 46 * u)
  if (dateLabel) {
    o.fillStyle = MUTED
    o.font = `600 ${20 * u}px ${FONT}`
    o.textAlign = 'right'
    o.fillText(dateLabel, x + w - 28 * u, y + 46 * u)
    o.textAlign = 'left'
  }
  list.forEach((r, i) => {
    const c = byId[r.companyId] ?? { name: r.companyId, color: '#999' }
    const ry = y + 80 * u + i * rowH
    o.fillStyle = MUTED
    o.font = `700 ${18 * u}px ${FONT}`
    o.fillText(String(r.rank), x + 28 * u, ry + 22 * u)
    o.fillStyle = c.color
    o.beginPath(); o.arc(x + 62 * u, ry + 15 * u, 8 * u, 0, Math.PI * 2); o.fill()
    o.fillStyle = TEXT
    o.font = `700 ${21 * u}px ${FONT}`
    o.fillText(lang === 'ko' && c.name_ko ? c.name_ko : c.name, x + 82 * u, ry + 22 * u)
    const val = r.secured >= 1000 ? `${(r.secured / 1000).toFixed(1)} GW` : `${Math.round(r.secured)} MW`
    o.textAlign = 'right'
    o.fillText(val, x + w - 28 * u, ry + 22 * u)
    o.textAlign = 'left'
    // 가동(AI) · 건설 · 계획 막대
    const bx = x + 82 * u, bw = w - 110 * u, by = ry + 30 * u, bh = 7 * u
    o.fillStyle = '#eef1f8'; o.fillRect(bx, by, bw, bh)
    let cx = bx
    for (const [v, col] of [[r.ai, styleOf('operating').color], [r.building, styleOf('under_construction').color], [r.planned, styleOf('planned').color]]) {
      const ww = (v / max) * bw
      o.fillStyle = col; o.fillRect(cx, by, ww, bh)
      cx += ww
    }
  })
  o.restore()
}
